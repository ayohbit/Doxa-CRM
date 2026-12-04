package com.doxa.crm.dto.customobject;

import com.doxa.crm.domain.enums.CustomFieldType;

import java.util.List;
import java.util.UUID;

public record CustomFieldResponse(
        UUID id,
        UUID objectId,
        String fieldKey,
        String label,
        CustomFieldType fieldType,
        boolean required,
        List<String> optionsJson,
        String section,
        int positionOrder,
        int gridWidth,
        boolean showInKanban,
        boolean showInTable
) {
}
