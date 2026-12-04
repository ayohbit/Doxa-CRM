package com.doxa.crm.service;

import com.doxa.crm.domain.entity.CustomField;
import com.doxa.crm.domain.entity.CustomObject;
import com.doxa.crm.domain.enums.CustomFieldType;
import com.doxa.crm.exception.InvalidRequestException;
import com.doxa.crm.exception.ResourceNotFoundException;
import com.doxa.crm.repository.CustomFieldRepository;
import com.doxa.crm.repository.CustomObjectRepository;
import com.doxa.crm.security.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;

@Service
@RequiredArgsConstructor
public class NativeCustomFieldService {

    private static final Map<String, Set<String>> BUILT_IN_FIELDS = Map.of(
            "contacts", Set.of("name", "email", "phone", "tags", "createdAt", "created"),
            "opportunities", Set.of(
                    "name", "stage", "stageSlug", "adSet", "revenueMonthly", "createdOn",
                    "value", "email", "phone", "createdAt")
    );

    private final CustomObjectRepository objectRepository;
    private final CustomFieldRepository fieldRepository;

    public Map<String, Object> validate(AuthUser user, String objectName, Map<String, Object> values) {
        Map<String, Object> input = values == null ? Map.of() : values;
        CustomObject object = objectRepository.findByLicenseIdAndName(user.getLicenseId(), objectName)
                .orElseThrow(() -> new ResourceNotFoundException("Object metadata not found"));
        Set<String> builtInKeys = BUILT_IN_FIELDS.getOrDefault(objectName, Set.of());
        Map<String, CustomField> customFields = new HashMap<>();
        fieldRepository.findAllByObjectIdOrderBySectionAscPositionOrderAsc(object.getId()).stream()
                .filter(field -> !builtInKeys.contains(field.getFieldKey()))
                .forEach(field -> customFields.put(field.getFieldKey(), field));

        Set<String> unknown = new HashSet<>(input.keySet());
        unknown.removeAll(customFields.keySet());
        if (!unknown.isEmpty()) {
            throw new InvalidRequestException("Unknown custom field: " + unknown.iterator().next());
        }

        customFields.forEach((key, field) -> {
            Object value = input.get(key);
            if (value == null) {
                if (field.isRequired()) {
                    throw new InvalidRequestException(field.getLabel() + " is required");
                }
                return;
            }
            if (!isValidValue(field, value)) {
                throw new InvalidRequestException("Invalid value for field " + key);
            }
        });
        return new HashMap<>(input);
    }

    private boolean isValidValue(CustomField field, Object value) {
        return switch (field.getFieldType()) {
            case TEXT -> value instanceof String text && (!field.isRequired() || !text.isBlank());
            case NUMBER, CURRENCY -> value instanceof Number;
            case BOOLEAN -> value instanceof Boolean;
            case DATE -> isDate(value);
            case SELECT -> value instanceof String option && field.getOptionsJson().contains(option);
        };
    }

    private boolean isDate(Object value) {
        if (!(value instanceof String text)) {
            return false;
        }
        try {
            LocalDate.parse(text);
            return true;
        } catch (DateTimeParseException exception) {
            return false;
        }
    }
}
