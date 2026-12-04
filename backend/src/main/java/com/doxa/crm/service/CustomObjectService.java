package com.doxa.crm.service;

import com.doxa.crm.domain.entity.CustomField;
import com.doxa.crm.domain.entity.CustomObject;
import com.doxa.crm.domain.entity.License;
import com.doxa.crm.domain.entity.UiLayoutConfig;
import com.doxa.crm.domain.enums.CustomFieldType;
import com.doxa.crm.dto.customobject.CustomFieldRequest;
import com.doxa.crm.dto.customobject.CustomFieldResponse;
import com.doxa.crm.dto.customobject.CustomObjectDetailResponse;
import com.doxa.crm.dto.customobject.CustomObjectRequest;
import com.doxa.crm.dto.customobject.CustomObjectResponse;
import com.doxa.crm.dto.customobject.FieldPositionRequest;
import com.doxa.crm.dto.customobject.ReorderFieldsRequest;
import com.doxa.crm.dto.customobject.UiLayoutResponse;
import com.doxa.crm.domain.enums.UserRole;
import com.doxa.crm.exception.InvalidRequestException;
import com.doxa.crm.exception.ResourceNotFoundException;
import com.doxa.crm.repository.CustomFieldRepository;
import com.doxa.crm.repository.CustomObjectRepository;
import com.doxa.crm.repository.LicenseRepository;
import com.doxa.crm.repository.UiLayoutConfigRepository;
import com.doxa.crm.security.AuthUser;
import com.doxa.crm.security.RolePolicy;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.JsonNode;

import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class CustomObjectService {

    private static final Pattern NAME_PATTERN = Pattern.compile("[a-z][a-z0-9_]*");

    private final CustomObjectRepository objectRepository;
    private final CustomFieldRepository fieldRepository;
    private final UiLayoutConfigRepository layoutRepository;
    private final LicenseRepository licenseRepository;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<CustomObjectResponse> listObjects(AuthUser user) {
        return objectRepository.findAllByLicenseIdOrderByLabelAsc(user.getLicenseId()).stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public List<CustomObjectDetailResponse> listActiveObjects(AuthUser user) {
        return objectRepository.findAllByLicenseIdOrderByLabelAsc(user.getLicenseId()).stream()
                .filter(CustomObject::isActive)
                .sorted((left, right) -> Integer.compare(left.getMenuOrder(), right.getMenuOrder()))
                .map(object -> new CustomObjectDetailResponse(
                        toResponse(object),
                        fieldsFor(object.getId()).stream().map(this::toResponse).toList()))
                .toList();
    }

    @Transactional(readOnly = true)
    public CustomObjectDetailResponse getActiveObject(AuthUser user, String name) {
        CustomObject object = objectRepository.findByLicenseIdAndName(user.getLicenseId(), name)
                .filter(CustomObject::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Object not found"));
        return new CustomObjectDetailResponse(
                toResponse(object),
                fieldsFor(object.getId()).stream().map(this::toResponse).toList());
    }

    @Transactional
    public CustomObjectResponse createObject(AuthUser user, CustomObjectRequest request) {
        RolePolicy.requireAdmin(user);
        if (objectRepository.existsByLicenseIdAndName(user.getLicenseId(), request.name())) {
            throw new IllegalStateException("An object with this name already exists");
        }
        CustomObject object = CustomObject.builder()
                .license(findLicense(user.getLicenseId()))
                .name(request.name())
                .label(request.label().trim())
                .pluralLabel(request.pluralLabel().trim())
                .icon(request.icon().trim())
                .menuOrder(request.menuOrder())
                .active(request.active())
                .build();
        return toResponse(objectRepository.save(object));
    }

    @Transactional
    public CustomObjectResponse updateObject(AuthUser user, UUID id, CustomObjectRequest request) {
        RolePolicy.requireAdmin(user);
        CustomObject object = findObject(id, user.getLicenseId());
        if (!object.getName().equals(request.name())
                && objectRepository.existsByLicenseIdAndName(user.getLicenseId(), request.name())) {
            throw new IllegalStateException("An object with this name already exists");
        }
        object.setName(request.name());
        object.setLabel(request.label().trim());
        object.setPluralLabel(request.pluralLabel().trim());
        object.setIcon(request.icon().trim());
        object.setMenuOrder(request.menuOrder());
        object.setActive(request.active());
        return toResponse(objectRepository.save(object));
    }

    @Transactional
    public void deleteObject(AuthUser user, UUID id) {
        RolePolicy.requireAdmin(user);
        CustomObject object = findObject(id, user.getLicenseId());
        if (Set.of("contacts", "opportunities").contains(object.getName())) {
            throw new IllegalStateException("Built-in CRM objects cannot be deleted");
        }
        objectRepository.delete(object);
    }

    @Transactional(readOnly = true)
    public List<CustomFieldResponse> listFields(AuthUser user, UUID objectId) {
        findObject(objectId, user.getLicenseId());
        return fieldsFor(objectId).stream().map(this::toResponse).toList();
    }

    @Transactional
    public CustomFieldResponse createField(AuthUser user, CustomFieldRequest request) {
        RolePolicy.requireAdmin(user);
        CustomObject object = findObject(request.objectId(), user.getLicenseId());
        validateField(request);
        if (fieldRepository.existsByObjectIdAndFieldKey(object.getId(), request.fieldKey())) {
            throw new IllegalStateException("A field with this key already exists");
        }
        return toResponse(fieldRepository.save(toEntity(request, object, null)));
    }

    @Transactional
    public CustomFieldResponse updateField(AuthUser user, UUID id, CustomFieldRequest request) {
        RolePolicy.requireAdmin(user);
        CustomField field = fieldRepository.findByIdAndObjectLicenseId(id, user.getLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("Field not found"));
        CustomObject object = findObject(request.objectId(), user.getLicenseId());
        validateField(request);
        if ((!field.getObject().getId().equals(object.getId()) || !field.getFieldKey().equals(request.fieldKey()))
                && fieldRepository.existsByObjectIdAndFieldKey(object.getId(), request.fieldKey())) {
            throw new IllegalStateException("A field with this key already exists");
        }
        return toResponse(fieldRepository.save(toEntity(request, object, field)));
    }

    @Transactional
    public void deleteField(AuthUser user, UUID id) {
        RolePolicy.requireAdmin(user);
        CustomField field = fieldRepository.findByIdAndObjectLicenseId(id, user.getLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("Field not found"));
        fieldRepository.delete(field);
    }

    @Transactional
    public List<CustomFieldResponse> reorderFields(AuthUser user, ReorderFieldsRequest request) {
        RolePolicy.requireAdmin(user);
        Set<UUID> ids = new HashSet<>();
        UUID objectId = null;
        List<CustomField> fields = request.fields().stream().map(position -> {
            if (!ids.add(position.id())) {
                throw new InvalidRequestException("Each field can appear only once in the reorder request");
            }
            return fieldRepository.findByIdAndObjectLicenseId(position.id(), user.getLicenseId())
                    .orElseThrow(() -> new ResourceNotFoundException("Field not found"));
        }).toList();
        for (int i = 0; i < fields.size(); i++) {
            CustomField field = fields.get(i);
            FieldPositionRequest position = request.fields().get(i);
            if (objectId == null) {
                objectId = field.getObject().getId();
            } else if (!objectId.equals(field.getObject().getId())) {
                throw new InvalidRequestException("Fields from different objects cannot be reordered together");
            }
            field.setPositionOrder(position.positionOrder());
            if (position.section() != null && !position.section().isBlank()) {
                field.setSection(position.section().trim());
            }
        }
        return fieldRepository.saveAll(fields).stream().map(this::toResponse).toList();
    }

    @Transactional(readOnly = true)
    public UiLayoutResponse getLayout(AuthUser user, String pageKey) {
        validatePageKey(pageKey);
        return layoutRepository.findByLicenseIdAndPageKey(user.getLicenseId(), pageKey)
                .map(layout -> new UiLayoutResponse(
                        layout.getPageKey(), objectMapper.valueToTree(layout.getLayoutJson()), layout.getUpdatedAt()))
                .orElseGet(() -> new UiLayoutResponse(
                        pageKey, objectMapper.createObjectNode(), null));
    }

    @Transactional
    public UiLayoutResponse saveLayout(AuthUser user, String pageKey, JsonNode layoutJson) {
        RolePolicy.requireAdmin(user);
        validatePageKey(pageKey);
        if (layoutJson == null || !layoutJson.isObject()) {
            throw new InvalidRequestException("Layout configuration must be a JSON object");
        }
        UiLayoutConfig layout = layoutRepository.findByLicenseIdAndPageKey(user.getLicenseId(), pageKey)
                .orElseGet(() -> UiLayoutConfig.builder()
                        .license(findLicense(user.getLicenseId()))
                        .pageKey(pageKey)
                        .build());
        layout.setLayoutJson(objectMapper.convertValue(
                layoutJson, new TypeReference<Map<String, Object>>() { }));
        layout = layoutRepository.save(layout);
        return new UiLayoutResponse(
                layout.getPageKey(), objectMapper.valueToTree(layout.getLayoutJson()), layout.getUpdatedAt());
    }

    @Transactional(readOnly = true)
    public List<CustomField> fieldsFor(UUID objectId) {
        return fieldRepository.findAllByObjectIdOrderBySectionAscPositionOrderAsc(objectId);
    }

    @Transactional(readOnly = true)
    public CustomObject findActiveObject(AuthUser user, String name) {
        return objectRepository.findByLicenseIdAndName(user.getLicenseId(), name)
                .filter(CustomObject::isActive)
                .orElseThrow(() -> new ResourceNotFoundException("Object not found"));
    }

    private CustomObject findObject(UUID id, UUID licenseId) {
        return objectRepository.findByIdAndLicenseId(id, licenseId)
                .orElseThrow(() -> new ResourceNotFoundException("Object not found"));
    }

    private License findLicense(UUID id) {
        return licenseRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("License not found"));
    }

    private void validateField(CustomFieldRequest request) {
        if (request.positionOrder() < 0 || request.gridWidth() < 1 || request.gridWidth() > 12) {
            throw new InvalidRequestException("Position must be non-negative and grid width must be between 1 and 12");
        }
        List<String> options = request.optionsJson();
        if (request.fieldType() == CustomFieldType.SELECT) {
            if (options == null || options.isEmpty()) {
                throw new InvalidRequestException("Select fields require at least one option");
            }
            if (options.stream().anyMatch(option -> option == null || option.isBlank())) {
                throw new InvalidRequestException("Select options must be non-empty strings");
            }
        }
    }

    private CustomField toEntity(CustomFieldRequest request, CustomObject object, CustomField field) {
        CustomField target = field != null ? field : new CustomField();
        target.setObject(object);
        target.setFieldKey(request.fieldKey());
        target.setLabel(request.label().trim());
        target.setFieldType(request.fieldType());
        target.setRequired(request.required());
        target.setOptionsJson(request.optionsJson() == null ? List.of() : List.copyOf(request.optionsJson()));
        target.setSection(request.section().trim());
        target.setPositionOrder(request.positionOrder());
        target.setGridWidth(request.gridWidth());
        target.setShowInKanban(request.showInKanban());
        target.setShowInTable(request.showInTable());
        return target;
    }

    private void validatePageKey(String pageKey) {
        if (pageKey == null || pageKey.length() > 100 || !NAME_PATTERN.matcher(pageKey).matches()) {
            throw new InvalidRequestException("Page key must be a lowercase identifier");
        }
    }

    private CustomObjectResponse toResponse(CustomObject object) {
        return new CustomObjectResponse(
                object.getId(), object.getName(), object.getLabel(), object.getPluralLabel(),
                object.getIcon(), object.getMenuOrder(), object.isActive());
    }

    private CustomFieldResponse toResponse(CustomField field) {
        return new CustomFieldResponse(
                field.getId(), field.getObject().getId(), field.getFieldKey(), field.getLabel(),
                field.getFieldType(), field.isRequired(), field.getOptionsJson(), field.getSection(),
                field.getPositionOrder(), field.getGridWidth(), field.isShowInKanban(), field.isShowInTable());
    }
}
