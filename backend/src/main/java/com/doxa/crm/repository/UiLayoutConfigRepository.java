package com.doxa.crm.repository;

import com.doxa.crm.domain.entity.UiLayoutConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface UiLayoutConfigRepository extends JpaRepository<UiLayoutConfig, UUID> {

    Optional<UiLayoutConfig> findByLicenseIdAndPageKey(UUID licenseId, String pageKey);
}
