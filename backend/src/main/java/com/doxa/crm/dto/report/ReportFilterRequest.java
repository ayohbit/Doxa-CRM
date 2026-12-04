package com.doxa.crm.dto.report;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record ReportFilterRequest(
        @NotBlank @Size(max = 80) String field,
        @NotBlank String operator,
        @NotNull @Size(max = 500) String value,
        @Size(max = 500) String valueTo
) {
}
