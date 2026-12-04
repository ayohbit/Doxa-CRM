package com.doxa.crm.dto.contact;

import jakarta.validation.constraints.NotBlank;

import java.util.List;
import java.util.Map;

public record CreateContactRequest(
        @NotBlank String name,
        String email,
        String phone,
        List<String> tags,
        Map<String, Object> customFields
) {
}
