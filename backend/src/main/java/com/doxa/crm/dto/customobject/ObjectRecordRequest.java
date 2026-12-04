package com.doxa.crm.dto.customobject;

import jakarta.validation.constraints.NotNull;
import tools.jackson.databind.JsonNode;

public record ObjectRecordRequest(@NotNull JsonNode dataJson) {
}
