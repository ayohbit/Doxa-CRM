package com.doxa.crm.dto.customobject;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotEmpty;

import java.util.List;

public record ReorderFieldsRequest(@NotEmpty List<@Valid FieldPositionRequest> fields) {
}
