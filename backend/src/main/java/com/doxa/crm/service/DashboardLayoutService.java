package com.doxa.crm.service;

import com.doxa.crm.domain.enums.CustomFieldType;
import com.doxa.crm.dto.dashboard.DashboardLayoutResponse;
import com.doxa.crm.dto.dashboard.DashboardWidgetConfig;
import com.doxa.crm.dto.dashboard.DashboardWidgetCreateRequest;
import com.doxa.crm.domain.entity.License;
import com.doxa.crm.domain.entity.UiLayoutConfig;
import com.doxa.crm.exception.InvalidRequestException;
import com.doxa.crm.exception.ResourceNotFoundException;
import com.doxa.crm.repository.CustomFieldRepository;
import com.doxa.crm.repository.CustomObjectRepository;
import com.doxa.crm.repository.LicenseRepository;
import com.doxa.crm.repository.UiLayoutConfigRepository;
import com.doxa.crm.security.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class DashboardLayoutService {

    private static final String PAGE_KEY = "dashboard";
    private static final Set<String> WIDGET_TYPES = Set.of(
            "funnel_summary", "kpi_card", "line_chart", "funnel_dropoff", "custom_object_metric");
    private static final Set<String> CHART_TYPES = Set.of("bar", "line", "area", "pie", "kpi");
    private static final Set<String> NATIVE_METRICS = Set.of(
            "ad_spend_leads", "ad_spend", "leads", "cash_collected", "revenue", "roas", "closes", "spend");

    private static final List<DashboardWidgetConfig> DEFAULT_WIDGETS = List.of(
            widget("default-funnel-summary", "funnel_summary", "Ad Spend / Leads",
                    "native", "kpi", 0, 4, "ad_spend_leads"),
            widget("default-cash-collected", "kpi_card", "Cash Collected",
                    "native", "kpi", 1, 1, "cash_collected"),
            widget("default-revenue", "kpi_card", "Revenue",
                    "native", "kpi", 2, 1, "revenue"),
            widget("default-roas", "kpi_card", "ROAS",
                    "native", "kpi", 3, 1, "roas"),
            widget("default-daily-spend", "line_chart", "Daily Spend",
                    "native", "line", 4, 2, "spend"),
            widget("default-funnel-dropoff", "funnel_dropoff", "Funnel Drop-off",
                    "native", "bar", 5, 2, null)
    );

    private final UiLayoutConfigRepository layoutRepository;
    private final LicenseRepository licenseRepository;
    private final CustomObjectRepository customObjectRepository;
    private final CustomFieldRepository customFieldRepository;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public DashboardLayoutResponse getLayout(AuthUser user) {
        return layoutRepository.findByLicenseIdAndPageKey(user.getLicenseId(), PAGE_KEY)
                .map(this::readLayout)
                .orElseGet(() -> new DashboardLayoutResponse(DEFAULT_WIDGETS));
    }

    @Transactional
    public DashboardLayoutResponse saveLayout(AuthUser user, List<DashboardWidgetConfig> widgets) {
        List<DashboardWidgetConfig> normalized = normalizeAndValidate(user, widgets);
        UiLayoutConfig layout = layoutRepository.findByLicenseIdAndPageKey(user.getLicenseId(), PAGE_KEY)
                .orElseGet(() -> UiLayoutConfig.builder()
                        .license(findLicense(user))
                        .pageKey(PAGE_KEY)
                        .build());
        Map<String, Object> layoutJson = new HashMap<>();
        layoutJson.put("widgets", normalized);
        layout.setLayoutJson(layoutJson);
        layout = layoutRepository.save(layout);
        return readLayout(layout);
    }

    @Transactional
    public DashboardLayoutResponse addWidget(AuthUser user, DashboardWidgetCreateRequest request) {
        List<DashboardWidgetConfig> widgets = new ArrayList<>(getLayout(user).widgets());
        DashboardWidgetConfig widget = new DashboardWidgetConfig(
                UUID.randomUUID().toString(),
                request.widgetType(),
                request.title(),
                request.metricSource(),
                request.chartType(),
                widgets.size(),
                request.colSpan(),
                request.visible(),
                request.metricKey(),
                request.objectName(),
                request.fieldKey(),
                request.aggregation());
        widgets.add(widget);
        return saveLayout(user, widgets);
    }

    @Transactional
    public DashboardLayoutResponse deleteWidget(AuthUser user, String widgetId) {
        List<DashboardWidgetConfig> widgets = new ArrayList<>(getLayout(user).widgets());
        boolean removed = widgets.removeIf(widget -> widget.id().equals(widgetId));
        if (!removed) {
            throw new ResourceNotFoundException("Dashboard widget not found");
        }
        return saveLayout(user, widgets);
    }

    private DashboardLayoutResponse readLayout(UiLayoutConfig layout) {
        JsonNode widgetsNode = objectMapper.valueToTree(layout.getLayoutJson()).path("widgets");
        if (!widgetsNode.isArray()) {
            throw new InvalidRequestException("Saved dashboard layout is invalid");
        }
        List<DashboardWidgetConfig> widgets = objectMapper.convertValue(
                widgetsNode, new TypeReference<List<DashboardWidgetConfig>>() { });
        return new DashboardLayoutResponse(widgets.stream()
                .sorted(Comparator.comparingInt(DashboardWidgetConfig::positionOrder))
                .toList());
    }

    private List<DashboardWidgetConfig> normalizeAndValidate(
            AuthUser user,
            List<DashboardWidgetConfig> widgets
    ) {
        if (widgets == null) {
            throw new InvalidRequestException("Dashboard widgets are required");
        }
        List<DashboardWidgetConfig> ordered = new ArrayList<>(widgets);
        ordered.sort(Comparator.comparingInt(DashboardWidgetConfig::positionOrder));
        Set<String> ids = new HashSet<>();
        List<DashboardWidgetConfig> normalized = new ArrayList<>(ordered.size());
        for (int index = 0; index < ordered.size(); index++) {
            DashboardWidgetConfig widget = ordered.get(index);
            validateWidget(user, widget);
            if (!ids.add(widget.id())) {
                throw new InvalidRequestException("Dashboard widget ids must be unique");
            }
            String aggregation = widget.metricSource().equals("custom_objects")
                    ? (widget.aggregation() == null || widget.aggregation().isBlank()
                    ? "count" : widget.aggregation())
                    : widget.aggregation();
            normalized.add(new DashboardWidgetConfig(
                    widget.id().trim(),
                    widget.widgetType(),
                    widget.title().trim(),
                    widget.metricSource(),
                    widget.chartType(),
                    index,
                    widget.colSpan(),
                    widget.visible(),
                    widget.metricKey(),
                    widget.objectName(),
                    widget.fieldKey(),
                    aggregation));
        }
        return normalized;
    }

    private void validateWidget(AuthUser user, DashboardWidgetConfig widget) {
        if (widget.id().length() > 100 || widget.title().isBlank() || widget.title().length() > 120) {
            throw new InvalidRequestException("Dashboard widget id or title is invalid");
        }
        if (!WIDGET_TYPES.contains(widget.widgetType())) {
            throw new InvalidRequestException("Unsupported dashboard widget type");
        }
        if (!CHART_TYPES.contains(widget.chartType())) {
            throw new InvalidRequestException("Unsupported dashboard chart type");
        }
        if (widget.colSpan() != 1 && widget.colSpan() != 2 && widget.colSpan() != 4) {
            throw new InvalidRequestException("Dashboard widget width must be 1, 2, or 4 columns");
        }
        if ("native".equals(widget.metricSource())) {
            boolean metricKeyRequired = !"funnel_dropoff".equals(widget.widgetType());
            if ((widget.metricKey() != null && !NATIVE_METRICS.contains(widget.metricKey()))
                    || (metricKeyRequired && widget.metricKey() == null)) {
                throw new InvalidRequestException("Unsupported native dashboard metric");
            }
            if ("custom_object_metric".equals(widget.widgetType())) {
                throw new InvalidRequestException("Custom object metrics require a custom object source");
            }
            return;
        }
        if (!"custom_objects".equals(widget.metricSource())
                || !"custom_object_metric".equals(widget.widgetType())
                || widget.objectName() == null
                || widget.objectName().isBlank()) {
            throw new InvalidRequestException("Custom dashboard metrics require an active custom object");
        }
        var object = customObjectRepository.findByLicenseIdAndName(user.getLicenseId(), widget.objectName())
                .filter(customObject -> customObject.isActive())
                .orElseThrow(() -> new ResourceNotFoundException("Custom object not found"));
        String aggregation = widget.aggregation() == null || widget.aggregation().isBlank()
                ? "count" : widget.aggregation();
        if (!Set.of("count", "sum", "group").contains(aggregation)) {
            throw new InvalidRequestException("Unsupported custom object aggregation");
        }
        if ("group".equals(aggregation) && "kpi".equals(widget.chartType())) {
            throw new InvalidRequestException("Grouped custom object metrics require a chart");
        }
        if ("count".equals(aggregation) && (widget.fieldKey() == null || widget.fieldKey().isBlank())) {
            return;
        }
        if (widget.fieldKey() == null || widget.fieldKey().isBlank()
                || !customFieldRepository.existsByObjectIdAndFieldKey(object.getId(), widget.fieldKey())) {
            throw new InvalidRequestException("Custom object field not found");
        }
        if ("sum".equals(aggregation)) {
            var field = customFieldRepository.findAllByObjectIdOrderBySectionAscPositionOrderAsc(object.getId())
                    .stream()
                    .filter(candidate -> candidate.getFieldKey().equals(widget.fieldKey()))
                    .findFirst()
                    .orElseThrow(() -> new InvalidRequestException("Custom object field not found"));
            if (field.getFieldType() != CustomFieldType.NUMBER
                    && field.getFieldType() != CustomFieldType.CURRENCY) {
                throw new InvalidRequestException("Only numeric custom fields can be summed");
            }
        }
    }

    private License findLicense(AuthUser user) {
        return licenseRepository.findById(user.getLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("License not found"));
    }

    private static DashboardWidgetConfig widget(
            String id,
            String widgetType,
            String title,
            String metricSource,
            String chartType,
            int positionOrder,
            int colSpan,
            String metricKey
    ) {
        return new DashboardWidgetConfig(
                id, widgetType, title, metricSource, chartType, positionOrder, colSpan, true,
                metricKey, null, null, null);
    }
}
