package com.doxa.crm.repository;

import com.doxa.crm.domain.entity.CustomField;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustomFieldRepository extends JpaRepository<CustomField, UUID> {

    List<CustomField> findAllByObjectIdOrderBySectionAscPositionOrderAsc(UUID objectId);

    Optional<CustomField> findByIdAndObjectLicenseId(UUID id, UUID licenseId);

    boolean existsByObjectIdAndFieldKey(UUID objectId, String fieldKey);
}
