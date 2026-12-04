package com.doxa.crm.service;

import com.doxa.crm.domain.entity.Contact;
import com.doxa.crm.domain.entity.CustomField;
import com.doxa.crm.domain.entity.CustomObject;
import com.doxa.crm.domain.entity.CustomReport;
import com.doxa.crm.domain.entity.ObjectRecord;
import com.doxa.crm.domain.entity.Opportunity;
import com.doxa.crm.dto.report.ReportColumnResponse;
import com.doxa.crm.dto.report.ReportDefinitionRequest;
import com.doxa.crm.dto.report.ReportDefinitionResponse;
import com.doxa.crm.dto.report.ReportFilterRequest;
import com.doxa.crm.dto.report.ReportGroupSummary;
import com.doxa.crm.dto.report.ReportPreviewResponse;
import com.doxa.crm.dto.report.ReportSourceResponse;
import com.doxa.crm.dto.report.ReportSummary;
import com.doxa.crm.exception.InvalidRequestException;
import com.doxa.crm.exception.ResourceNotFoundException;
import com.doxa.crm.repository.ContactRepository;
import com.doxa.crm.repository.CustomFieldRepository;
import com.doxa.crm.repository.CustomObjectRepository;
import com.doxa.crm.repository.CustomReportRepository;
import com.doxa.crm.repository.LicenseRepository;
import com.doxa.crm.repository.ObjectRecordRepository;
import com.doxa.crm.repository.OpportunityRepository;
import com.doxa.crm.repository.spec.CrmSpecifications;
import com.doxa.crm.security.AuthUser;
import lombok.RequiredArgsConstructor;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.time.format.DateTimeParseException;
import java.util.ArrayList;
import java.util.Collection;
import java.util.Comparator;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Consumer;
import java.util.function.Function;

@Service
@RequiredArgsConstructor
public class CustomReportService {

    private static final int SOURCE_PAGE_SIZE = 200;
    private static final int DEFAULT_PREVIEW_SIZE = 25;
    private static final Set<String> CHART_TYPES = Set.of("table", "bar", "line", "pie");
    private static final Set<String> AGGREGATIONS = Set.of("count", "sum");
    private static final Set<String> FILTER_OPERATORS = Set.of("equals", "contains", "gt", "lt", "between");
    private static final Set<String> NUMERIC_TYPES = Set.of("NUMBER", "CURRENCY");

    private final ContactRepository contactRepository;
    private final OpportunityRepository opportunityRepository;
    private final ObjectRecordRepository objectRecordRepository;
    private final CustomObjectRepository customObjectRepository;
    private final CustomFieldRepository customFieldRepository;
    private final CustomReportRepository customReportRepository;
    private final LicenseRepository licenseRepository;
    private final CustomObjectService customObjectService;
    private final ObjectMapper objectMapper;

    @Transactional(readOnly = true)
    public List<ReportSourceResponse> listSources(AuthUser user) {
        List<ReportSourceResponse> sources = new ArrayList<>();
        sources.add(sourceSchema(user, "contacts").toResponse());
        sources.add(sourceSchema(user, "opportunities").toResponse());
        customObjectService.listActiveObjects(user).stream()
                .filter(detail -> !isNative(detail.object().name()))
                .map(detail -> sourceSchema(user, detail.object().name()).toResponse())
                .forEach(sources::add);
        return sources;
    }

    @Transactional(readOnly = true)
    public List<ReportDefinitionResponse> list(AuthUser user) {
        return customReportRepository.findAllByLicenseIdOrderByUpdatedAtDesc(user.getLicenseId())
                .stream()
                .map(this::toResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public ReportDefinitionResponse get(AuthUser user, UUID id) {
        return toResponse(findReport(user, id));
    }

    @Transactional
    public ReportDefinitionResponse create(AuthUser user, ReportDefinitionRequest request) {
        NormalizedDefinition definition = normalizeAndValidate(user, request, true);
        CustomReport report = CustomReport.builder()
                .license(licenseRepository.getReferenceById(user.getLicenseId()))
                .name(definition.name())
                .description(definition.description())
                .targetObject(definition.targetObject())
                .selectedFields(definition.selectedFields())
                .filters(toFilterMaps(definition.filters()))
                .groupBy(definition.groupBy())
                .aggregation(definition.aggregation())
                .aggregateField(definition.aggregateField())
                .chartType(definition.chartType())
                .build();
        return toResponse(customReportRepository.save(report));
    }

    @Transactional
    public ReportDefinitionResponse update(AuthUser user, UUID id, ReportDefinitionRequest request) {
        NormalizedDefinition definition = normalizeAndValidate(user, request, true);
        CustomReport report = findReport(user, id);
        report.setName(definition.name());
        report.setDescription(definition.description());
        report.setTargetObject(definition.targetObject());
        report.setSelectedFields(definition.selectedFields());
        report.setFilters(toFilterMaps(definition.filters()));
        report.setGroupBy(definition.groupBy());
        report.setAggregation(definition.aggregation());
        report.setAggregateField(definition.aggregateField());
        report.setChartType(definition.chartType());
        return toResponse(customReportRepository.save(report));
    }

    @Transactional
    public void delete(AuthUser user, UUID id) {
        customReportRepository.delete(findReport(user, id));
    }

    @Transactional(readOnly = true)
    public ReportPreviewResponse preview(AuthUser user, ReportDefinitionRequest request) {
        NormalizedDefinition definition = normalizeAndValidate(user, request, false);
        return execute(user, definition, definition.page(), definition.size());
    }

    @Transactional(readOnly = true)
    public ReportPreviewResponse run(AuthUser user, UUID id, int page, int size) {
        if (page < 0 || size < 1 || size > 100) {
            throw new InvalidRequestException("Page must be non-negative and size must be between 1 and 100");
        }
        CustomReport report = findReport(user, id);
        ReportDefinitionRequest request = new ReportDefinitionRequest(
                report.getName(),
                report.getDescription(),
                report.getTargetObject(),
                report.getSelectedFields(),
                fromFilterMaps(report.getFilters()),
                report.getGroupBy(),
                report.getAggregation(),
                report.getAggregateField(),
                report.getChartType(),
                page,
                size);
        NormalizedDefinition definition = normalizeAndValidate(user, request, true);
        return execute(user, definition, page, size);
    }

    private ReportPreviewResponse execute(
            AuthUser user,
            NormalizedDefinition definition,
            int page,
            int size
    ) {
        SourceSchema schema = sourceSchema(user, definition.targetObject());
        long offset = (long) page * size;
        long pageEnd = offset + size;
        long[] matchedRows = {0};
        BigDecimal[] totalValue = {BigDecimal.ZERO};
        List<Map<String, Object>> rows = new ArrayList<>();
        Map<String, SummaryAccumulator> groups = new LinkedHashMap<>();

        Consumer<Map<String, Object>> acceptRow = sourceRow -> {
            if (!matchesFilters(sourceRow, definition.filters(), schema.fieldsByKey())) {
                return;
            }
            long rowIndex = matchedRows[0]++;
            BigDecimal aggregateValue = aggregateValue(sourceRow, definition);
            totalValue[0] = totalValue[0].add(aggregateValue);
            if (definition.groupBy() != null) {
                String label = displayValue(sourceRow.get(definition.groupBy()));
                SummaryAccumulator summary = groups.computeIfAbsent(label, ignored -> new SummaryAccumulator());
                summary.count++;
                summary.value = summary.value.add(aggregateValue);
            }
            if (rowIndex >= offset && rowIndex < pageEnd) {
                Map<String, Object> projected = new LinkedHashMap<>();
                for (String field : definition.selectedFields()) {
                    projected.put(field, sourceRow.get(field));
                }
                rows.add(projected);
            }
        };

        switch (definition.targetObject()) {
            case "contacts" -> scanContacts(user, acceptRow);
            case "opportunities" -> scanOpportunities(user, acceptRow);
            default -> scanObjectRecords(user, schema.customObject(), acceptRow);
        }

        List<ReportGroupSummary> groupSummaries = groups.entrySet().stream()
                .map(entry -> new ReportGroupSummary(
                        entry.getKey(),
                        entry.getValue().count,
                        definition.aggregation().equals("sum")
                                ? entry.getValue().value
                                : BigDecimal.valueOf(entry.getValue().count)))
                .sorted(Comparator.comparing(ReportGroupSummary::label, String.CASE_INSENSITIVE_ORDER))
                .toList();
        BigDecimal displayedTotal = definition.aggregation().equals("sum")
                ? totalValue[0]
                : BigDecimal.valueOf(matchedRows[0]);
        int totalPages = (int) ((matchedRows[0] + size - 1) / size);
        return new ReportPreviewResponse(
                definition.selectedFields().stream().map(schema.fieldsByKey()::get).toList(),
                rows,
                new ReportSummary(matchedRows[0], definition.aggregation(), displayedTotal, groupSummaries),
                page,
                size,
                totalPages);
    }

    private void scanContacts(AuthUser user, Consumer<Map<String, Object>> consumer) {
        Specification<Contact> specification = Specification
                .where(CrmSpecifications.contactBelongsToLicense(user.getLicenseId()))
                .and(CrmSpecifications.contactMatchesRole(user));
        scanPages(page -> contactRepository.findAll(specification, page), this::contactRow, consumer);
    }

    private void scanOpportunities(AuthUser user, Consumer<Map<String, Object>> consumer) {
        Specification<Opportunity> specification = Specification
                .where(CrmSpecifications.opportunityBelongsToLicense(user.getLicenseId()))
                .and(CrmSpecifications.opportunityMatchesRole(user))
                .and(CrmSpecifications.fetchContactAndStage());
        scanPages(page -> opportunityRepository.findAll(specification, page), this::opportunityRow, consumer);
    }

    private void scanObjectRecords(
            AuthUser user,
            CustomObject object,
            Consumer<Map<String, Object>> consumer
    ) {
        scanPages(
                page -> objectRecordRepository.findAllByObjectIdAndLicenseId(object.getId(), user.getLicenseId(), page),
                this::objectRecordRow,
                consumer);
    }

    private <T> void scanPages(
            Function<PageRequest, Page<T>> fetchPage,
            Function<T, Map<String, Object>> rowMapper,
            Consumer<Map<String, Object>> consumer
    ) {
        Sort sort = Sort.by(Sort.Direction.DESC, "createdAt").and(Sort.by(Sort.Direction.ASC, "id"));
        int pageNumber = 0;
        Page<T> page;
        do {
            page = fetchPage.apply(PageRequest.of(pageNumber++, SOURCE_PAGE_SIZE, sort));
            page.getContent().stream().map(rowMapper).forEach(consumer);
        } while (page.hasNext());
    }

    private Map<String, Object> contactRow(Contact contact) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", contact.getId().toString());
        row.put("name", contact.getName());
        row.put("email", contact.getEmail());
        row.put("phone", contact.getPhone());
        row.put("tags", contact.getTags());
        row.put("createdAt", contact.getCreatedAt());
        row.put("updatedAt", contact.getUpdatedAt());
        contact.getCustomFields().forEach(row::putIfAbsent);
        return row;
    }

    private Map<String, Object> opportunityRow(Opportunity opportunity) {
        Map<String, Object> row = new LinkedHashMap<>();
        row.put("id", opportunity.getId().toString());
        row.put("name", opportunity.getContact().getName());
        row.put("email", opportunity.getContact().getEmail());
        row.put("phone", opportunity.getContact().getPhone());
        row.put("stage", opportunity.getStage().getName());
        row.put("status", opportunity.getStatus().name());
        row.put("value", opportunity.getValue());
        row.put("currency", opportunity.getCurrency());
        row.put("adSet", opportunity.getAdSet());
        row.put("revenueMonthly", opportunity.getRevenueMonthly());
        row.put("source", opportunity.getSource().name());
        row.put("lostReason", opportunity.getLostReason());
        row.put("createdAt", opportunity.getCreatedAt());
        row.put("createdOn", opportunity.getCreatedAt());
        row.put("updatedAt", opportunity.getUpdatedAt());
        opportunity.getCustomFields().forEach(row::putIfAbsent);
        return row;
    }

    private Map<String, Object> objectRecordRow(ObjectRecord record) {
        Map<String, Object> row = new LinkedHashMap<>(record.getDataJson());
        row.put("id", record.getId().toString());
        row.put("createdAt", record.getCreatedAt());
        row.put("updatedAt", record.getUpdatedAt());
        return row;
    }

    private boolean matchesFilters(
            Map<String, Object> row,
            List<ReportFilterRequest> filters,
            Map<String, ReportColumnResponse> columns
    ) {
        return filters.stream().allMatch(filter ->
                matchesFilter(row.get(filter.field()), columns.get(filter.field()).fieldType(), filter));
    }

    private boolean matchesFilter(Object actual, String fieldType, ReportFilterRequest filter) {
        return switch (filter.operator()) {
            case "equals" -> equalValues(actual, filter.value(), fieldType);
            case "contains" -> containsValue(actual, filter.value());
            case "gt" -> compareValues(actual, filter.value(), fieldType) > 0;
            case "lt" -> compareValues(actual, filter.value(), fieldType) < 0;
            case "between" -> compareValues(actual, filter.value(), fieldType) >= 0
                    && compareValues(actual, filter.valueTo(), fieldType) <= 0;
            default -> false;
        };
    }

    private boolean equalValues(Object actual, String expected, String fieldType) {
        if (actual == null) {
            return expected.isEmpty();
        }
        if (actual instanceof Collection<?> values) {
            return values.stream().anyMatch(value -> value != null
                    && value.toString().equalsIgnoreCase(expected));
        }
        return compareValues(actual, expected, fieldType) == 0;
    }

    private boolean containsValue(Object actual, String expected) {
        if (actual instanceof Collection<?> values) {
            return values.stream().anyMatch(value -> value != null
                    && value.toString().toLowerCase().contains(expected.toLowerCase()));
        }
        return actual != null && actual.toString().toLowerCase().contains(expected.toLowerCase());
    }

    private int compareValues(Object actual, String expected, String fieldType) {
        if (actual == null) {
            return -1;
        }
        if (NUMERIC_TYPES.contains(fieldType)) {
            return toBigDecimal(actual).compareTo(new BigDecimal(expected));
        }
        if ("DATE".equals(fieldType)) {
            return asDate(actual).compareTo(LocalDate.parse(expected));
        }
        if ("BOOLEAN".equals(fieldType)) {
            return Boolean.compare(Boolean.TRUE.equals(actual), Boolean.parseBoolean(expected));
        }
        return actual.toString().compareToIgnoreCase(expected);
    }

    private BigDecimal aggregateValue(Map<String, Object> row, NormalizedDefinition definition) {
        if (!definition.aggregation().equals("sum")) {
            return BigDecimal.ONE;
        }
        Object value = row.get(definition.aggregateField());
        return value == null ? BigDecimal.ZERO : toBigDecimal(value);
    }

    private SourceSchema sourceSchema(AuthUser user, String targetObject) {
        if ("contacts".equals(targetObject)) {
            return nativeSchema(user, targetObject, "Contacts", contactColumns());
        }
        if ("opportunities".equals(targetObject)) {
            return nativeSchema(user, targetObject, "Opportunities", opportunityColumns());
        }
        CustomObject object = customObjectService.findActiveObject(user, targetObject);
        Map<String, ReportColumnResponse> columns = new LinkedHashMap<>();
        for (CustomField field : customObjectService.fieldsFor(object.getId())) {
            putField(columns, field);
        }
        columns.putIfAbsent("createdAt", column("createdAt", "Created", "DATE"));
        columns.putIfAbsent("updatedAt", column("updatedAt", "Updated", "DATE"));
        return new SourceSchema(
                object.getName(), object.getPluralLabel(), List.copyOf(columns.values()), columns, object);
    }

    private SourceSchema nativeSchema(
            AuthUser user,
            String name,
            String label,
            List<ReportColumnResponse> baseFields
    ) {
        Map<String, ReportColumnResponse> columns = new LinkedHashMap<>();
        baseFields.forEach(field -> columns.put(field.key(), field));
        customObjectRepository.findByLicenseIdAndName(user.getLicenseId(), name)
                .filter(CustomObject::isActive)
                .ifPresent(object -> customFieldRepository
                        .findAllByObjectIdOrderBySectionAscPositionOrderAsc(object.getId())
                        .forEach(field -> {
                            if ("createdOn".equals(field.getFieldKey())
                                    && "opportunities".equals(name)) {
                                columns.putIfAbsent("createdOn", new ReportColumnResponse(
                                        "createdOn", field.getLabel(), field.getFieldType().name(),
                                        field.getOptionsJson()));
                            } else {
                                columns.putIfAbsent(field.getFieldKey(), new ReportColumnResponse(
                                        field.getFieldKey(), field.getLabel(), field.getFieldType().name(),
                                        field.getOptionsJson()));
                            }
                        }));
        CustomObject object = customObjectRepository.findByLicenseIdAndName(user.getLicenseId(), name)
                .filter(CustomObject::isActive)
                .orElse(null);
        return new SourceSchema(name, label, List.copyOf(columns.values()), columns, object);
    }

    private void putField(Map<String, ReportColumnResponse> columns, CustomField field) {
        columns.putIfAbsent(field.getFieldKey(), new ReportColumnResponse(
                field.getFieldKey(),
                field.getLabel(),
                field.getFieldType().name(),
                field.getOptionsJson()));
    }

    private List<ReportColumnResponse> contactColumns() {
        return List.of(
                column("name", "Name", "TEXT"),
                column("email", "Email", "TEXT"),
                column("phone", "Phone", "TEXT"),
                column("tags", "Tags", "TEXT"),
                column("createdAt", "Created", "DATE"),
                column("updatedAt", "Updated", "DATE"));
    }

    private List<ReportColumnResponse> opportunityColumns() {
        return List.of(
                column("name", "Contact", "TEXT"),
                column("email", "Email", "TEXT"),
                column("phone", "Phone", "TEXT"),
                column("stage", "Stage", "SELECT"),
                column("status", "Status", "SELECT"),
                column("value", "Value", "CURRENCY"),
                column("currency", "Currency", "TEXT"),
                column("adSet", "Ad Set", "TEXT"),
                column("revenueMonthly", "Revenue Monthly", "TEXT"),
                column("source", "Source", "TEXT"),
                column("lostReason", "Lost Reason", "TEXT"),
                column("createdAt", "Created", "DATE"),
                column("updatedAt", "Updated", "DATE"));
    }

    private ReportColumnResponse column(String key, String label, String type) {
        return new ReportColumnResponse(key, label, type, List.of());
    }

    private NormalizedDefinition normalizeAndValidate(
            AuthUser user,
            ReportDefinitionRequest request,
            boolean requireName
    ) {
        SourceSchema schema = sourceSchema(user, request.targetObject());
        String name = request.name() == null ? "" : request.name().trim();
        if (requireName && name.isBlank()) {
            throw new InvalidRequestException("Report name is required");
        }
        if (request.selectedFields().size() > 20) {
            throw new InvalidRequestException("Reports may select at most 20 fields");
        }
        Set<String> selected = new HashSet<>();
        for (String field : request.selectedFields()) {
            if (!selected.add(field) || !schema.fieldsByKey().containsKey(field)) {
                throw new InvalidRequestException("Selected report fields must be unique and belong to the target object");
            }
        }
        List<ReportFilterRequest> filters = request.filters() == null ? List.of() : request.filters();
        if (filters.size() > 20) {
            throw new InvalidRequestException("Reports may contain at most 20 filters");
        }
        filters.forEach(filter -> validateFilter(filter, schema));
        String groupBy = blankToNull(request.groupBy());
        if (groupBy != null && !schema.fieldsByKey().containsKey(groupBy)) {
            throw new InvalidRequestException("Group-by field does not belong to the target object");
        }
        String aggregation = blankToDefault(request.aggregation(), "count").toLowerCase();
        if (!AGGREGATIONS.contains(aggregation)) {
            throw new InvalidRequestException("Unsupported report aggregation");
        }
        String aggregateField = blankToNull(request.aggregateField());
        if (aggregation.equals("sum")) {
            ReportColumnResponse aggregateColumn = schema.fieldsByKey().get(aggregateField);
            if (aggregateColumn == null || !NUMERIC_TYPES.contains(aggregateColumn.fieldType())) {
                throw new InvalidRequestException("Sum aggregation requires a numeric field");
            }
        } else {
            aggregateField = null;
        }
        String chartType = request.chartType().toLowerCase();
        if (!CHART_TYPES.contains(chartType)) {
            throw new InvalidRequestException("Unsupported report chart type");
        }
        if (!"table".equals(chartType) && groupBy == null) {
            throw new InvalidRequestException("Choose a group-by field before selecting a chart");
        }
        int page = request.page() == null ? 0 : request.page();
        int size = request.size() == null ? DEFAULT_PREVIEW_SIZE : request.size();
        if (page < 0 || size < 1 || size > 100) {
            throw new InvalidRequestException("Page must be non-negative and size must be between 1 and 100");
        }
        return new NormalizedDefinition(
                name,
                request.description() == null ? "" : request.description().trim(),
                schema.targetObject(),
                List.copyOf(request.selectedFields()),
                List.copyOf(filters),
                groupBy,
                aggregation,
                aggregateField,
                chartType,
                page,
                size);
    }

    private void validateFilter(ReportFilterRequest filter, SourceSchema schema) {
        ReportColumnResponse column = schema.fieldsByKey().get(filter.field());
        if (column == null || !FILTER_OPERATORS.contains(filter.operator())) {
            throw new InvalidRequestException("Filter field or operator is not supported");
        }
        String type = column.fieldType();
        switch (filter.operator()) {
            case "contains" -> {
                if (!Set.of("TEXT", "SELECT").contains(type)) {
                    throw new InvalidRequestException("Contains filters require a text field");
                }
            }
            case "gt", "lt", "between" -> {
                if (!NUMERIC_TYPES.contains(type) && !"DATE".equals(type)) {
                    throw new InvalidRequestException("Comparison filters require a number or date field");
                }
                validateFilterValue(filter.value(), type);
                if ("between".equals(filter.operator())) {
                    if (filter.valueTo() == null || filter.valueTo().isBlank()) {
                        throw new InvalidRequestException("Between filters require an end value");
                    }
                    validateFilterValue(filter.valueTo(), type);
                }
            }
            case "equals" -> validateFilterValue(filter.value(), type);
            default -> throw new InvalidRequestException("Unsupported filter operator");
        }
    }

    private void validateFilterValue(String value, String type) {
        try {
            if (NUMERIC_TYPES.contains(type)) {
                new BigDecimal(value);
            } else if ("DATE".equals(type)) {
                LocalDate.parse(value);
            } else if ("BOOLEAN".equals(type)
                    && !Set.of("true", "false").contains(value.toLowerCase())) {
                throw new InvalidRequestException("Boolean filters accept true or false");
            }
        } catch (NumberFormatException | DateTimeParseException exception) {
            throw new InvalidRequestException("Filter value does not match the field type");
        }
    }

    private BigDecimal toBigDecimal(Object value) {
        if (value instanceof BigDecimal decimal) {
            return decimal;
        }
        if (value instanceof Number number) {
            return new BigDecimal(number.toString());
        }
        return new BigDecimal(value.toString());
    }

    private LocalDate asDate(Object value) {
        if (value instanceof Instant instant) {
            return instant.atZone(ZoneOffset.UTC).toLocalDate();
        }
        if (value instanceof java.sql.Date date) {
            return date.toLocalDate();
        }
        String text = value.toString();
        if (text.length() > 10 && text.charAt(10) == 'T') {
            return Instant.parse(text).atZone(ZoneOffset.UTC).toLocalDate();
        }
        return LocalDate.parse(text);
    }

    private String displayValue(Object value) {
        return value == null || value.toString().isBlank() ? "(Sem valor)" : value.toString();
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    private String blankToDefault(String value, String fallback) {
        return value == null || value.isBlank() ? fallback : value.trim();
    }

    private boolean isNative(String targetObject) {
        return "contacts".equals(targetObject) || "opportunities".equals(targetObject);
    }

    private CustomReport findReport(AuthUser user, UUID id) {
        return customReportRepository.findByIdAndLicenseId(id, user.getLicenseId())
                .orElseThrow(() -> new ResourceNotFoundException("Report not found"));
    }

    private List<Map<String, Object>> toFilterMaps(List<ReportFilterRequest> filters) {
        return filters.stream().map(filter -> {
            Map<String, Object> value = new LinkedHashMap<>();
            value.put("field", filter.field());
            value.put("operator", filter.operator());
            value.put("value", filter.value());
            value.put("valueTo", filter.valueTo());
            return value;
        }).toList();
    }

    private List<ReportFilterRequest> fromFilterMaps(List<Map<String, Object>> filters) {
        if (filters == null || filters.isEmpty()) {
            return List.of();
        }
        return objectMapper.convertValue(filters, new TypeReference<List<ReportFilterRequest>>() { });
    }

    private ReportDefinitionResponse toResponse(CustomReport report) {
        return new ReportDefinitionResponse(
                report.getId(),
                report.getName(),
                report.getDescription(),
                report.getTargetObject(),
                report.getSelectedFields(),
                fromFilterMaps(report.getFilters()),
                report.getGroupBy(),
                report.getAggregation(),
                report.getAggregateField(),
                report.getChartType(),
                report.getCreatedAt(),
                report.getUpdatedAt());
    }

    private record SourceSchema(
            String targetObject,
            String label,
            List<ReportColumnResponse> fields,
            Map<String, ReportColumnResponse> fieldsByKey,
            CustomObject customObject
    ) {
        ReportSourceResponse toResponse() {
            return new ReportSourceResponse(targetObject, label, fields);
        }
    }

    private record NormalizedDefinition(
            String name,
            String description,
            String targetObject,
            List<String> selectedFields,
            List<ReportFilterRequest> filters,
            String groupBy,
            String aggregation,
            String aggregateField,
            String chartType,
            int page,
            int size
    ) {
    }

    private static final class SummaryAccumulator {
        private long count;
        private BigDecimal value = BigDecimal.ZERO;
    }
}
