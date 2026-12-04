package com.doxa.crm.repository;

import com.doxa.crm.domain.entity.ObjectRecord;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ObjectRecordRepository extends JpaRepository<ObjectRecord, UUID> {

    Page<ObjectRecord> findAllByObjectIdAndLicenseId(UUID objectId, UUID licenseId, Pageable pageable);

    Optional<ObjectRecord> findByIdAndObjectIdAndLicenseId(UUID id, UUID objectId, UUID licenseId);
}
