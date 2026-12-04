package com.doxa.crm.dto.report;

import java.math.BigDecimal;
import java.util.List;

public record ReportSummary(
        long totalRows,
        String aggregation,
        BigDecimal totalValue,
        List<ReportGroupSummary> groups
) {
}
