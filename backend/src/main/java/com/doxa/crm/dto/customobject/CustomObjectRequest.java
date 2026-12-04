package com.doxa.crm.dto.customobject;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CustomObjectRequest(
        @NotBlank
        @Pattern(regexp = "[a-z][a-z0-9_]*", message = "must start with a lowercase letter and contain only lowercase letters, numbers, or underscores")
        @Size(max = 80)
        String name,
        @NotBlank @Size(max = 120) String label,
        @NotBlank @Size(max = 120) String pluralLabel,
        @NotBlank @Size(max = 80) String icon,
        @Min(0) int menuOrder,
        boolean active
) {
}
