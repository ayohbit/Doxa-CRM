package com.doxa.crm;

import com.doxa.crm.config.TestDataConfig;
import com.doxa.crm.domain.entity.CustomField;
import com.doxa.crm.domain.entity.CustomObject;
import com.doxa.crm.domain.enums.CustomFieldType;
import com.doxa.crm.repository.CustomFieldRepository;
import com.doxa.crm.repository.CustomObjectRepository;
import com.doxa.crm.repository.LicenseRepository;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.context.annotation.Import;
import org.springframework.http.MediaType;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.delete;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.patch;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.put;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
@ActiveProfiles("test")
@Import(TestDataConfig.class)
class CustomObjectApiTest {

    @Autowired
    private MockMvc mockMvc;

    @Autowired
    private JsonMapper jsonMapper;

    @Autowired
    private CustomObjectRepository customObjectRepository;

    @Autowired
    private CustomFieldRepository customFieldRepository;

    @Autowired
    private LicenseRepository licenseRepository;

    @Test
    void adminCanManageDynamicSchemaLayoutsAndRecords() throws Exception {
        String adminJwt = login("admin@demo.doxa.com");

        MvcResult objectResult = mockMvc.perform(post("/api/admin/objects")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"support_cases","label":"Support Case","pluralLabel":"Support Cases","icon":"LifeBuoy","menuOrder":3,"active":true}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode object = jsonMapper.readTree(objectResult.getResponse().getContentAsString());
        String objectId = object.path("id").asString();
        assertThat(object.path("menuOrder").asInt()).isEqualTo(3);

        MvcResult fieldResult = mockMvc.perform(post("/api/admin/fields")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"objectId":"%s","fieldKey":"subject","label":"Subject","fieldType":"TEXT","required":true,"optionsJson":[],"section":"Details","positionOrder":0,"gridWidth":8,"showInKanban":true,"showInTable":true}
                                """.formatted(objectId)))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode field = jsonMapper.readTree(fieldResult.getResponse().getContentAsString());
        String fieldId = field.path("id").asString();

        mockMvc.perform(patch("/api/admin/fields/reorder")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fields":[{"id":"%s","positionOrder":2,"section":"Overview"}]}
                                """.formatted(fieldId)))
                .andExpect(status().isOk());

        mockMvc.perform(put("/api/admin/layouts/opportunities_board")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"layoutJson":{"cardFieldKeys":["subject"],"columns":2}}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(post("/api/objects/support_cases/records")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dataJson":{}}
                                """))
                .andExpect(status().isBadRequest());

        MvcResult recordResult = mockMvc.perform(post("/api/objects/support_cases/records")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dataJson":{"subject":"Cannot sign in"}}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode record = jsonMapper.readTree(recordResult.getResponse().getContentAsString());
        String recordId = record.path("id").asString();
        assertThat(record.path("dataJson").path("subject").asString()).isEqualTo("Cannot sign in");

        mockMvc.perform(put("/api/objects/support_cases/records/" + recordId)
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"dataJson":{"subject":"Resolved"}}
                                """))
                .andExpect(status().isOk());

        mockMvc.perform(delete("/api/objects/support_cases/records/" + recordId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNoContent());

        MvcResult layoutResult = mockMvc.perform(get("/api/admin/layouts/opportunities_board")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(jsonMapper.readTree(layoutResult.getResponse().getContentAsString())
                .path("layoutJson").path("columns").asInt()).isEqualTo(2);
    }

    @Test
    void dashboardWidgetLayoutDefaultsPersistsAndSupportsCustomObjects() throws Exception {
        String adminJwt = login("admin@demo.doxa.com");

        MvcResult defaultResult = mockMvc.perform(get("/api/dashboard/layout")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode defaultWidgets = jsonMapper.readTree(defaultResult.getResponse().getContentAsString())
                .path("widgets");
        assertThat(defaultWidgets.size()).isEqualTo(6);
        assertThat(defaultWidgets.get(0).path("title").asString()).isEqualTo("Ad Spend / Leads");

        MvcResult objectResult = mockMvc.perform(post("/api/admin/objects")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"dashboard_metrics","label":"Dashboard Metric","pluralLabel":"Dashboard Metrics","icon":"Boxes","menuOrder":20,"active":true}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        assertThat(jsonMapper.readTree(objectResult.getResponse().getContentAsString())
                .path("name").asString()).isEqualTo("dashboard_metrics");
        CustomObject metricsObject = customObjectRepository.findById(
                java.util.UUID.fromString(jsonMapper.readTree(objectResult.getResponse().getContentAsString())
                        .path("id").asString())).orElseThrow();
        customFieldRepository.save(CustomField.builder()
                .object(metricsObject)
                .fieldKey("status")
                .label("Status")
                .fieldType(CustomFieldType.SELECT)
                .required(false)
                .optionsJson(java.util.List.of("Active", "Closed"))
                .section("Details")
                .positionOrder(0)
                .gridWidth(12)
                .build());

        MvcResult createdWidgetResult = mockMvc.perform(post("/api/dashboard/widgets")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"widgetType":"custom_object_metric","title":"Metrics by status","metricSource":"custom_objects","chartType":"pie","colSpan":2,"visible":true,"metricKey":null,"objectName":"dashboard_metrics","fieldKey":"status","aggregation":"group"}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode createdWidgets = jsonMapper.readTree(createdWidgetResult.getResponse().getContentAsString())
                .path("widgets");
        assertThat(createdWidgets.size()).isEqualTo(7);
        JsonNode createdWidget = createdWidgets.get(6);
        String widgetId = createdWidget.path("id").asString();
        assertThat(createdWidget.path("objectName").asString()).isEqualTo("dashboard_metrics");

        mockMvc.perform(put("/api/dashboard/layout")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"widgets":[{"id":"persisted-chart","widgetType":"line_chart","title":"Daily Spend Saved","metricSource":"native","chartType":"area","positionOrder":4,"colSpan":4,"visible":false,"metricKey":"spend","objectName":null,"fieldKey":null,"aggregation":null},{"id":"persisted-widget","widgetType":"kpi_card","title":"Leads Saved","metricSource":"native","chartType":"kpi","positionOrder":1,"colSpan":2,"visible":true,"metricKey":"leads","objectName":null,"fieldKey":null,"aggregation":null}]}
                                """))
                .andExpect(status().isOk());

        MvcResult savedResult = mockMvc.perform(get("/api/dashboard/layout")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode savedWidgets = jsonMapper.readTree(savedResult.getResponse().getContentAsString())
                .path("widgets");
        assertThat(savedWidgets.size()).isEqualTo(2);
        assertThat(savedWidgets.get(0).path("id").asString()).isEqualTo("persisted-widget");
        assertThat(savedWidgets.get(0).path("positionOrder").asInt()).isZero();
        assertThat(savedWidgets.get(0).path("title").asString()).isEqualTo("Leads Saved");
        assertThat(savedWidgets.get(0).path("metricSource").asString()).isEqualTo("native");
        assertThat(savedWidgets.get(0).path("chartType").asString()).isEqualTo("kpi");
        assertThat(savedWidgets.get(0).path("colSpan").asInt()).isEqualTo(2);
        assertThat(savedWidgets.get(0).path("visible").asBoolean()).isTrue();
        assertThat(savedWidgets.get(1).path("id").asString()).isEqualTo("persisted-chart");
        assertThat(savedWidgets.get(1).path("positionOrder").asInt()).isEqualTo(1);
        assertThat(savedWidgets.get(1).path("title").asString()).isEqualTo("Daily Spend Saved");
        assertThat(savedWidgets.get(1).path("chartType").asString()).isEqualTo("area");
        assertThat(savedWidgets.get(1).path("colSpan").asInt()).isEqualTo(4);
        assertThat(savedWidgets.get(1).path("visible").asBoolean()).isFalse();

        mockMvc.perform(delete("/api/dashboard/widgets/persisted-widget")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk());
        MvcResult remainingResult = mockMvc.perform(get("/api/dashboard/layout")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode remainingWidgets = jsonMapper.readTree(remainingResult.getResponse().getContentAsString())
                .path("widgets");
        assertThat(remainingWidgets.size()).isEqualTo(1);
        assertThat(remainingWidgets.get(0).path("id").asString()).isEqualTo("persisted-chart");
        assertThat(remainingWidgets.get(0).path("positionOrder").asInt()).isZero();

        mockMvc.perform(delete("/api/dashboard/widgets/persisted-chart")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk());
        MvcResult emptyResult = mockMvc.perform(get("/api/dashboard/layout")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isOk())
                .andReturn();
        assertThat(jsonMapper.readTree(emptyResult.getResponse().getContentAsString())
                .path("widgets").size()).isZero();

        mockMvc.perform(delete("/api/dashboard/widgets/" + widgetId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNotFound());
    }

    @Test
    void metadataWritesAreAdminOnlyAndReadsAreTenantScoped() throws Exception {
        String closerJwt = login("closer@demo.doxa.com");
        mockMvc.perform(post("/api/admin/objects")
                        .header("Authorization", "Bearer " + closerJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"blocked_object","label":"Blocked","pluralLabel":"Blocked","icon":"Ban","menuOrder":1,"active":true}
                                """))
                .andExpect(status().isForbidden());

        var otherLicense = licenseRepository.findById(TestDataConfig.LICENSE_OTHER_ID).orElseThrow();
        customObjectRepository.save(CustomObject.builder()
                .license(otherLicense)
                .name("private_records")
                .label("Private Record")
                .pluralLabel("Private Records")
                .icon("Lock")
                .active(true)
                .build());

        String adminJwt = login("admin@demo.doxa.com");
        mockMvc.perform(get("/api/objects/private_records")
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNotFound());

        mockMvc.perform(put("/api/admin/layouts/sidebar_menu")
                        .header("Authorization", "Bearer " + closerJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"layoutJson":{"items":[]}}
                                """))
                .andExpect(status().isForbidden());
    }

    @Test
    void nativeContactAndOpportunityCustomFieldsPersistAndValidate() throws Exception {
        String adminJwt = login("admin@demo.doxa.com");
        var license = licenseRepository.findById(TestDataConfig.LICENSE_DEMO_ID).orElseThrow();
        CustomObject contacts = customObjectRepository.save(CustomObject.builder()
                .license(license)
                .name("contacts")
                .label("Contact")
                .pluralLabel("Contacts")
                .icon("Users")
                .active(true)
                .build());
        CustomObject opportunities = customObjectRepository.save(CustomObject.builder()
                .license(license)
                .name("opportunities")
                .label("Opportunity")
                .pluralLabel("Opportunities")
                .icon("Target")
                .active(true)
                .build());
        customFieldRepository.save(CustomField.builder()
                .object(contacts)
                .fieldKey("favorite_color")
                .label("Favorite color")
                .fieldType(CustomFieldType.TEXT)
                .required(true)
                .optionsJson(java.util.List.of())
                .section("Details")
                .gridWidth(12)
                .build());
        customFieldRepository.save(CustomField.builder()
                .object(opportunities)
                .fieldKey("internal_code")
                .label("Internal code")
                .fieldType(CustomFieldType.TEXT)
                .required(true)
                .optionsJson(java.util.List.of())
                .section("Details")
                .gridWidth(12)
                .build());

        mockMvc.perform(post("/api/contacts")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Custom Field Contact","email":"custom-field-contact@example.com","customFields":{}}
                                """))
                .andExpect(status().isBadRequest());

        MvcResult contactResult = mockMvc.perform(post("/api/contacts")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"name":"Custom Field Contact","email":"custom-field-contact@example.com","customFields":{"favorite_color":"blue"}}
                                """))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode contact = jsonMapper.readTree(contactResult.getResponse().getContentAsString());
        assertThat(contact.path("customFields").path("favorite_color").asString()).isEqualTo("blue");

        MvcResult opportunityResult = mockMvc.perform(post("/api/opportunities")
                        .header("Authorization", "Bearer " + adminJwt)
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"contactId":"%s","stageSlug":"new-lead","customFields":{"internal_code":"OP-42"}}
                                """.formatted(contact.path("id").asString())))
                .andExpect(status().isCreated())
                .andReturn();
        JsonNode opportunity = jsonMapper.readTree(opportunityResult.getResponse().getContentAsString());
        String opportunityId = opportunity.path("id").asString();
        assertThat(opportunity.path("customFields").path("internal_code").asString()).isEqualTo("OP-42");

        mockMvc.perform(delete("/api/opportunities/" + opportunityId)
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNoContent());
        mockMvc.perform(delete("/api/contacts/" + contact.path("id").asString())
                        .header("Authorization", "Bearer " + adminJwt))
                .andExpect(status().isNoContent());
    }

    private String login(String email) throws Exception {
        MvcResult result = mockMvc.perform(post("/api/auth/login")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"email":"%s","password":"password123"}
                                """.formatted(email)))
                .andExpect(status().isOk())
                .andReturn();
        return jsonMapper.readTree(result.getResponse().getContentAsString()).path("token").asString();
    }
}
