package com.doxa.crm.dto.customobject;

import com.doxa.crm.domain.enums.CustomFieldType;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;
import java.util.UUID;

public record CustomFieldRequest(
        @NotNull UUID objectId,
        @NotBlank
        @Pattern(regexp = "[a-z][a-z0-9_]*", message = "must start with a lowercase letter and contain only lowercase letters, numbers, or underscores")
        @Size(max = 80)
        String fieldKey,
        @NotBlank @Size(max = 120) String label,
        @NotNull CustomFieldType fieldType,
        boolean required,
        List<String> optionsJson,
        @NotBlank @Size(max = 120) String section,
        @Min(0) int positionOrder,
        @Min(1) @Max(12) int gridWidth,
        boolean showInKanban,
        boolean showInTable
) {
}
