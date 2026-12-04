package com.doxa.crm.repository;

import com.doxa.crm.domain.entity.CustomObject;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface CustomObjectRepository extends JpaRepository<CustomObject, UUID> {

    List<CustomObject> findAllByLicenseIdOrderByLabelAsc(UUID licenseId);

    Optional<CustomObject> findByIdAndLicenseId(UUID id, UUID licenseId);

    Optional<CustomObject> findByLicenseIdAndName(UUID licenseId, String name);

    boolean existsByLicenseIdAndName(UUID licenseId, String name);
}
