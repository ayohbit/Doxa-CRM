package com.doxa.crm.dto.customobject;

import jakarta.validation.constraints.NotNull;
import tools.jackson.databind.JsonNode;

public record UiLayoutRequest(@NotNull JsonNode layoutJson) {
}
