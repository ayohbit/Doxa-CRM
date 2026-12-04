package com.doxa.crm.dto.customobject;

import tools.jackson.databind.JsonNode;

import java.time.Instant;
import java.util.UUID;

public record ObjectRecordResponse(
        UUID id,
        String objectName,
        JsonNode dataJson,
        Instant createdAt,
        Instant updatedAt
) {
}
