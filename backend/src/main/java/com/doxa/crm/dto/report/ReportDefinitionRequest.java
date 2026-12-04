package com.doxa.crm.dto.report;

import jakarta.validation.Valid;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.util.List;

public record ReportDefinitionRequest(
        @Size(max = 120) String name,
        @Size(max = 2000) String description,
        @NotBlank @Size(max = 80) String targetObject,
        @NotEmpty List<@NotBlank @Size(max = 80) String> selectedFields,
        List<@Valid ReportFilterRequest> filters,
        @Size(max = 80) String groupBy,
        String aggregation,
        @Size(max = 80) String aggregateField,
        @NotBlank String chartType,
        @Min(0) Integer page,
        @Min(1) @Max(100) Integer size
) {
}
