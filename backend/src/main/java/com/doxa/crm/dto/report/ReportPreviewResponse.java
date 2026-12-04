package com.doxa.crm.dto.report;

import java.util.List;
import java.util.Map;

public record ReportPreviewResponse(
        List<ReportColumnResponse> columns,
        List<Map<String, Object>> rows,
        ReportSummary summary,
        int page,
        int size,
        int totalPages
) {
}
