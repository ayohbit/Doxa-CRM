package com.doxa.crm.dto.customobject;

import java.util.List;

public record CustomObjectDetailResponse(CustomObjectResponse object, List<CustomFieldResponse> fields) {
}
