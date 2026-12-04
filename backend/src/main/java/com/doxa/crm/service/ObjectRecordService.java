package com.doxa.crm.service;

import com.doxa.crm.domain.entity.CustomField;
import com.doxa.crm.domain.entity.CustomObject;
import com.doxa.crm.domain.entity.License;
import com.doxa.crm.domain.entity.ObjectRecord;
import com.doxa.crm.domain.enums.CustomFieldType;
import com.doxa.crm.dto.common.PageResponse;
import com.doxa.crm.dto.customobject.ObjectRecordRequest;
import com.doxa.crm.dto.customobject.ObjectRecordResponse;
import com.doxa.crm.exception.InvalidRequestException;
import com.doxa.crm.exception.ResourceNotFoundException;
import com.doxa.crm.repository.LicenseRepository;
import com.doxa.crm.repository.ObjectRecordRepository;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.security.RolePolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.JsonNode;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ObjectRecordService {

    private final ObjectRecordRepository recordRepository;
    private final LicenseRepository licenseRepository;
    private final CustomObjectService customObjectService;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public PageResponse<ObjectRecordResponse> list(AuthUser user, String objectName, int page, int size) {
        validatePage(page, size);
        CustomObject object = customObjectService.findActiveObject(user, objectName);
        return PageResponse.from(recordRepository
                .findAllByObjectIdAndLicenseId(object.getId(), user.getLicenseId(),
                        PageRequest.of(page, size, Sort.by(Sort.Direction.DESC, "createdAt")))
                .map(this::toResponse));
    }

    @Transactional(readOnly = true)
    public ObjectRecordResponse get(AuthUser user, String objectName, UUID recordId) {
        CustomObject object = customObjectService.findActiveObject(user, objectName);
        return toResponse(findRecord(user, object, recordId));
    }

    @Transactional
    public ObjectRecordResponse create(AuthUser user, String objectName, ObjectRecordRequest request) {
        RolePolicy.requireWriteAccess(user);
        CustomObject object = customObjectService.findActiveObject(user, objectName);
        JsonNode data = validateData(object, request.dataJson());
        License license = licenseRepository.findById(user.getLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("License not found"));
        ObjectRecord record = ObjectRecord.builder()
                .license(license)
                .object(object)
                .dataJson(toMap(data))
                .build();
        return toResponse(recordRepository.save(record));
    }

    @Transactional
    public ObjectRecordResponse update(
            AuthUser user,
            String objectName,
            UUID recordId,
            ObjectRecordRequest request
    ) {
        RolePolicy.requireWriteAccess(user);
        CustomObject object = customObjectService.findActiveObject(user, objectName);
        ObjectRecord record = findRecord(user, object, recordId);
        record.setDataJson(toMap(validateData(object, request.dataJson())));
        return toResponse(recordRepository.save(record));
    }

    @Transactional
    public void delete(AuthUser user, String objectName, UUID recordId) {
        RolePolicy.requireWriteAccess(user);
        CustomObject object = customObjectService.findActiveObject(user, objectName);
        recordRepository.delete(findRecord(user, object, recordId));
    }

    private ObjectRecord findRecord(AuthUser user, CustomObject object, UUID recordId) {
        return recordRepository.findByIdAndObjectIdAndLicenseId(recordId, object.getId(), user.getLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("Record not found"));
    }

    private JsonNode validateData(CustomObject object, JsonNode data) {
        if (data == null || !data.isObject()) {
            throw new InvalidRequestException("Record data must be a JSON object");
        }
        Map<String, CustomField> fieldsByKey = new HashMap<>();
        customObjectService.fieldsFor(object.getId())
                .forEach(field -> fieldsByKey.put(field.getFieldKey(), field));

        Set<String> providedKeys = new HashSet<>();
        data.properties().forEach(entry -> providedKeys.add(entry.getKey()));
        Set<String> unknownKeys = new HashSet<>(providedKeys);
        unknownKeys.removeAll(fieldsByKey.keySet());
        if (!unknownKeys.isEmpty()) {
            throw new InvalidRequestException("Unknown field: " + unknownKeys.iterator().next());
        }

        for (CustomField field : fieldsByKey.values()) {
            JsonNode value = data.get(field.getFieldKey());
            if (value == null || value.isNull()) {
                if (field.isRequired()) {
                    throw new InvalidRequestException(field.getLabel() + " is required");
                }
                continue;
            }
            validateValue(field, value);
        }
        return data.deepCopy();
    }

    private void validateValue(CustomField field, JsonNode value) {
        boolean valid = switch (field.getFieldType()) {
            case TEXT -> value.isTextual();
            case NUMBER, CURRENCY -> value.isNumber();
            case BOOLEAN -> value.isBoolean();
            case DATE -> isDate(value);
            case SELECT -> isValidOption(field, value);
        };
        if (!valid) {
            throw new InvalidRequestException("Invalid value for field " + field.getFieldKey());
        }
        if (field.getFieldType() == CustomFieldType.TEXT && field.isRequired() && value.asText().isBlank()) {
            throw new InvalidRequestException(field.getLabel() + " is required");
        }
    }

    private boolean isDate(JsonNode value) {
        if (!value.isTextual()) {
            return false;
        }
        try {
            LocalDate.parse(value.asText());
            return true;
        } catch (DateTimeParseException exception) {
            return false;
        }
    }

    private boolean isValidOption(CustomField field, JsonNode value) {
        return value.isTextual()
                && field.getOptionsJson().stream().anyMatch(option -> option.equals(value.asText()));
    }

    private void validatePage(int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new InvalidRequestException("Page must be non-negative and size must be between 1 and 100");
        }
    }

    private ObjectRecordResponse toResponse(ObjectRecord record) {
        return new ObjectRecordResponse(
                record.getId(), record.getObject().getName(),
                objectMapper.valueToTree(record.getDataJson()),
                record.getCreatedAt(), record.getUpdatedAt());
    }

    private Map<String, Object> toMap(JsonNode data) {
        return objectMapper.convertValue(data, new TypeReference<Map<String, Object>>() { });
    }
}
