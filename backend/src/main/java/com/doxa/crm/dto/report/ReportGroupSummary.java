package com.doxa.crm.dto.report;

import java.math.BigDecimal;

public record ReportGroupSummary(
        String label,
        long count,
        BigDecimal value
) {
}
