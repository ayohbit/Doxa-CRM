package com.doxa.crm.dto.customobject;

import java.util.UUID;

public record CustomObjectResponse(
        UUID id,
        String name,
        String label,
        String pluralLabel,
        String icon,
        int menuOrder,
        boolean active
) {
}
