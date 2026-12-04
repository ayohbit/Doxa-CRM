package com.doxa.crm.repository;

import com.doxa.crm.domain.entity.CustomReport;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustomReportRepository extends JpaRepository<CustomReport, UUID> {

    List<CustomReport> findAllByLicenseIdOrderByUpdatedAtDesc(UUID licenseId);

    Optional<CustomReport> findByIdAndLicenseId(UUID id, UUID licenseId);
}
