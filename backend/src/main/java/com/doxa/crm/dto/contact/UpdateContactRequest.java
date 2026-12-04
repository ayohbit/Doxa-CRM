package com.doxa.crm.dto.contact;

import java.util.List;
import java.util.Map;

public record UpdateContactRequest(
        String name,
        String email,
        String phone,
        List<String> tags,
        Map<String, Object> customFields
) {
}
