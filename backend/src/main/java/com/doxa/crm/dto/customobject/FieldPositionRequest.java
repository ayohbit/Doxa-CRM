package com.doxa.crm.dto.customobject;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.UUID;

public record FieldPositionRequest(
        @NotNull UUID id,
        @Min(0) int positionOrder,
        String section
) {
}
