package com.doxa.crm.dto.customobject;

import tools.jackson.databind.JsonNode;

import java.time.Instant;

public record UiLayoutResponse(String pageKey, JsonNode layoutJson, Instant updatedAt) {
}
