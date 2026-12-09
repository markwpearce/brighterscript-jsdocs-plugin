# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

-   Releases are now made with GitHub Actions workflows that follow the RokuCommunity release process (an Initialize Release workflow opens a `release/<version>` PR; merging it publishes to npm), replacing `release-it` ([#22](https://github.com/markwpearce/brighterscript-jsdocs-plugin/issues/22))

## [0.8.1] - 2026-07-23

### Fixed

-   Enum and const values containing BrightScript hex literals (`&hFF0000FF`) are now normalized to valid JS syntax (`0xFF0000FF`) before being emitted, instead of breaking jsdoc's parser ([#14](https://github.com/markwpearce/brighterscript-jsdocs-plugin/issues/14))

## [0.7.3]

### Fixed

-   Wrong file in package.json

## [0.7.2]

### Added

-   Support for Brighterscript Interfaces, Consts, Enums

### Changed

-   Brighterscript Namespaces are not placed under modules
-   Much better and consistent JSdoc output
-   Added unit tests
-   Migrated to TypeScript

## [0.6.0]

### Added

-   Previous Release
