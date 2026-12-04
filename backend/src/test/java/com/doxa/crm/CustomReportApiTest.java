package com.doxa.crm;

import com.doxa.crm.config.TestDataConfig;
import com.doxa.crm.domain.entity.User;
import com.doxa.crm.domain.enums.UserRole;
import com.doxa.crm.repository.LicenseRepository;
import com.doxa.crm.repository.UserRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestDataConfig.class)
class CustomReportApiTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private LicenseRepository licenseRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private PasswordEncoder passwordEncoder;

    @Test
    void buildsRunsAndScopesSavedCustomObjectReports() throws Exception {
        String adminJwt = login("admin@demo.doxa.com", "password123");
        String suffix = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
        String objectName = "report_data_" + suffix;
        String reportName = "Open report " + suffix;

        MvcResult objectResult = mockMvc.perform(post("/api/admin/objects")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"%s","label":"Report record","pluralLabel":"Report records","icon":"Boxes","menuOrder":30,"active":true}
                                """.formatted(objectName)))
                .andExpect(status().isCreated())
                .andReturn();
        String objectId = jsonMapper.readTree(objectResult.getResponse().getContentAsString())
                .path("id").asString();

        mockMvc.perform(post("/api/admin/fields")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"objectId":"%s","fieldKey":"status","label":"Status","fieldType":"SELECT","required":true,"optionsJson":["Open","Closed"],"section":"Details","positionOrder":0,"gridWidth":6,"showInKanban":true,"showInTable":true}
                                """.formatted(objectId)))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/admin/fields")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"objectId":"%s","fieldKey":"amount","label":"Amount","fieldType":"CURRENCY","required":true,"optionsJson":[],"section":"Details","positionOrder":1,"gridWidth":6,"showInKanban":false,"showInTable":true}
                                """.formatted(objectId)))
                .andExpect(status().isCreated());

        mockMvc.perform(post("/api/objects/" + objectName + "/records")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dataJson":{"status":"Open","amount":42.5}}
                                """))
                .andExpect(status().isCreated());
        mockMvc.perform(post("/api/objects/" + objectName + "/records")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dataJson":{"status":"Closed","amount":12}}
                                """))
                .andExpect(status().isCreated());

        MvcResult sourcesResult = mockMvc.perform(get("/api/reports/sources")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode sources = jsonMapper.readTree(sourcesResult.getResponse().getContentAsString());
        assertThat(sources.toString()).contains("\"targetObject\":\"contacts\"");
        assertThat(sources.toString()).contains("\"targetObject\":\"opportunities\"");
        assertThat(sources.toString()).contains("\"targetObject\":\"" + objectName + "\"");

        MvcResult contactsPreviewResult = mockMvc.perform(post("/api/reports/preview")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"targetObject":"contacts","selectedFields":["name","email"],"filters":[{"field":"name","operator":"equals","value":"Demo Contact"}],"chartType":"table"}
                                """))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode contactsPreview = jsonMapper.readTree(contactsPreviewResult.getResponse().getContentAsString());
        assertThat(contactsPreview.path("summary").path("totalRows").asInt()).isEqualTo(1);
        assertThat(contactsPreview.path("rows").get(0).path("email").asString()).isEqualTo("demo@example.com");

        String reportRequest = """
                {"name":"%s","description":"Filtered custom report","targetObject":"%s","selectedFields":["status","amount"],"filters":[{"field":"status","operator":"equals","value":"Open","valueTo":null}],"groupBy":"status","aggregation":"sum","aggregateField":"amount","chartType":"bar","page":0,"size":10}
                """.formatted(reportName, objectName);
        MvcResult previewResult = mockMvc.perform(post("/api/reports/preview")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportRequest))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode preview = jsonMapper.readTree(previewResult.getResponse().getContentAsString());
        assertThat(preview.path("summary").path("totalRows").asInt())
                .as("Preview response: %s", preview)
                .isEqualTo(1);
        assertThat(preview.path("rows").get(0).path("status").asString()).isEqualTo("Open");
        assertThat(preview.path("rows").get(0).path("amount").asDouble()).isEqualTo(42.5);
        assertThat(preview.path("summary").path("groups").get(0).path("label").asString()).isEqualTo("Open");
        assertThat(preview.path("summary").path("groups").get(0).path("value").asDouble()).isEqualTo(42.5);

        MvcResult createdResult = mockMvc.perform(post("/api/reports")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportRequest))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode created = jsonMapper.readTree(createdResult.getResponse().getContentAsString());
        String reportId = created.path("id").asString();
        assertThat(jsonMapper.readTree(mockMvc.perform(get("/api/reports")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn().getResponse().getContentAsString()).toString()).contains(reportId);

        MvcResult runResult = mockMvc.perform(get("/api/reports/" + reportId + "/run")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(jsonMapper.readTree(runResult.getResponse().getContentAsString())
                .path("summary").path("totalRows").asInt()).isEqualTo(1);
        mockMvc.perform(put("/api/reports/" + reportId)
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content(reportRequest.replace(reportName, reportName + " Updated")))
                .andExpect(status().isOk());

        String otherEmail = "reports-" + suffix + "@other.doxa.com";
        userRepository.save(User.builder()
                .license(licenseRepository.getReferenceById(TestDataConfig.LICENSE_OTHER_ID))
                .email(otherEmail)
                .passwordHash(passwordEncoder.encode("other-password"))
                .role(UserRole.ADMIN)
                .build());
        String otherJwt = login(otherEmail, "other-password");
        mockMvc.perform(get("/api/reports")
                        .header("Authorization", "Bearer " + otherJwt))
                .andExpect(status().isOk())
                .andExpect(org.springframework.test.web.servlet.result.MockMvcResultMatchers.content()
                        .json("[]"));
        mockMvc.perform(get("/api/reports/" + reportId)
                        .header("Authorization", "Bearer " + otherJwt))
                .andExpect(status().isNotFound());

        mockMvc.perform(delete("/api/reports/" + reportId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNoContent());
        mockMvc.perform(get("/api/reports/" + reportId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNotFound());
    }

    private String login(String email, String password) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"%s"}
                                """.formatted(email, password)))
                .andExpect(status().isOk())
                .andReturn();
        return jsonMapper.readTree(result.getResponse().getContentAsString())
                .path("token").asString();
    }
}
