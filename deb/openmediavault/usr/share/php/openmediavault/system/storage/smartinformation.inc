<?php

/**
 * This file is part of OpenMediaVault.
 *
 * @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
 * @author    Volker Theile <volker.theile@openmediavault.org>
 * @copyright Copyright (c) 2009-2026 Volker Theile
 *
 * OpenMediaVault is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License as published by
 * the Free Software Foundation, either version 3 of the License, or
 * any later version.
 *
 * OpenMediaVault is distributed in the hope that it will be useful,
 * but WITHOUT ANY WARRANTY; without even the implied warranty of
 * MERCHANTABILITY or FITNESS FOR A PARTICULAR PURPOSE.  See the
 * GNU General Public License for more details.
 *
 * You should have received a copy of the GNU General Public License
 * along with OpenMediaVault. If not, see <https://www.gnu.org/licenses/>.
 */

namespace OMV\System\Storage;

/**
 * This class implements methods to get and process S.M.A.R.T.
 * AT Attachment (ATA) information and properties.
 * @ingroup api
 */
class SmartInformation
{
    protected $sd = null;
    protected $noCheck = null;
    // The decoded `smartctl --json` output.
    private $data = null;
    // TRUE if `$data` contains the `smartctl --xall` output.
    private $dataAll = false;
    private $informationCache = null;
    private $attrDesc = [
        1 => "Frequency of errors while reading raw data from the disk",
        2 => "Average efficiency of the disk",
        3 => "Time needed to spin up the disk",
        4 => "Number of spindle start/stop cycles",
        5 => "Number of remapped sectors",
        6 => "Margin of a channel while reading data",
        7 => "Frequency of errors while positioning",
        8 => "Average efficiency of operations while positioning",
        9 => "Number of hours elapsed in the power-on state",
        10 => "Number of retry attempts to spin up",
        11 => "Number of attempts to calibrate the device",
        12 => "Number of power-on events",
        13 => "Frequency of errors while reading from the disk",
        173 => "Counts the maximum worst erase count on any block",
        187 => "Number of errors that could not be recovered using hardware ECC",
        188 => "The count of aborted operations due to HDD timeout",
        189 => "Number of times a recording head is flying outside its normal operating range",
        190 => "Airflow temperature of the drive",
        191 => "Frequency of mistakes as a result of impact loads",
        192 => "Number of power-off or emergency retract cycles",
        193 => "Number of cycles into landing zone position",
        194 => "Current internal temperature of the drive",
        195 => "Number of ECC on-the-fly errors",
        196 => "Number of remapping operations",
        197 => "Number of sectors waiting to be remapped",
        198 => "The total number of uncorrectable errors when reading/writing a sector",
        199 => "Number of CRC errors during UDMA mode",
        200 => "Number of errors found when writing a sector",
        201 => "Number of off-track errors",
        203 => "Number of ECC errors",
        204 => "Number of errors corrected by software ECC",
        205 => "Number of errors due to high temperature",
        206 => "Height of heads above the disk surface",
        207 => "Amount of high current used to spin up the drive",
        208 => "Number of buzz routines to spin up the drive",
        209 => "Drive’s seek performance during offline operations",
        220 => "Distance the disk has shifted relative to the spindle",
        221 => "Number of errors as a result of impact loads as detected by a shock sensor",
        222 => "Number of hours in general operational state",
        223 => "Number of times head changes position",
        224 => "Load on drive caused by friction in mechanical parts of the store",
        225 => "Total number of load cycles",
        226 => "General time for loading in a drive",
        227 => "Number of attempts to compensate for platter speed variations",
        228 => "Number of power-off retract events",
        230 => "Amplitude of heads trembling in running mode",
        231 => "Temperature of the drive",
        232 => "Number of physical erase cycles completed on the drive as a percentage of the maximum physical erase cycles the drive supports",
        233 => "Number of hours elapsed in the power-on state",
        235 => "Number of available reserved blocks as a percentage of the total number of reserved blocks",
        240 => "Time spent during the positioning of the drive heads",
        250 => "Number of errors while reading from a disk",
        251 => "Number of remaining spare blocks as a percentage of the total number of spare blocks available",
        252 => "Total number of bad flash blocks the drive detected since it was first initialized in manufacturing",
        254 => "Number of detected free fall events"
    ];

    public const SMART_ASSESSMENT_GOOD = "GOOD";
    public const SMART_ASSESSMENT_BAD_ATTRIBUTE_IN_THE_PAST = "BAD_ATTRIBUTE_IN_THE_PAST";
    public const SMART_ASSESSMENT_BAD_SECTOR = "BAD_SECTOR";
    public const SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW = "BAD_ATTRIBUTE_NOW";
    public const SMART_ASSESSMENT_BAD_SECTOR_MANY = "BAD_SECTOR_MANY";
    public const SMART_ASSESSMENT_BAD_STATUS = "BAD_STATUS";

    /**
     * Constructor
     * @param sd The storage device object. Defaults to NULL.
     */
    public function __construct($sd)
    {
        $sd->assertHasSmartSupport();
        $this->sd = $sd;
    }

    /**
     * Execute `smartctl` with the given arguments.
     * @param array $args The command arguments.
     * @return array The command output.
     * @throw \OMV\ExecException
     */
    private function execSmartctl(array $args): array
    {
        // Deny the parallel execution of the smartctl command for
        // this device. This is necessary to prevent an increasing
        // of the ATA error count of the device.
        $mutex = new \OMV\Mutex(__CLASS__.__METHOD__.$this->sd->getDeviceFile());

        if (!is_null($this->noCheck)) {
            $args[] = sprintf("--nocheck=%s", escapeshellarg(
                $this->noCheck
            ));
        }
        if (!empty($this->sd->getSmartDeviceType())) {
            $args[] = sprintf("--device=%s", $this->sd->getSmartDeviceType());
        }
        $args[] = $this->sd->getDeviceFile();
        $cmd = new \OMV\System\Process("smartctl", $args);
        $cmd->setRedirect2to1();
        $cmd->setQuiet(true);
        $cmd->execute($output, $exitStatus);
        // Check the exit status:
        // Bit 0: Command line did not parse.
        // Bit 1: Device open failed, or device did not return an
        //        IDENTIFY DEVICE structure, or device is in a low-power
        //        mode (see the `--nocheck` option). When `--nocheck` is
        //        configured, Bit 1 is the expected exit code for devices
        //        in standby/sleep mode and must not be treated as an error.
        //        Differentiate by checking the output for the explicit
        //        STANDBY/SLEEP message.
        if (($exitStatus & 0x01) || (($exitStatus & 0x02) && (is_null($this->noCheck) ||
                1 !== preg_match(
                    '/Device is in (STANDBY|SLEEP)\S* mode, exit\(\d+\)/i',
                    implode("\n", $output)
                )))) {
            throw new \OMV\ExecException($cmd, $output, $exitStatus);
        }
        return $output;
    }

    /**
     * Get the S.M.A.R.T. information as decoded `smartctl --json` output.
     * @param bool $all Set to TRUE to get the `smartctl --xall` output,
     *   which also contains the non-SMART information. Defaults to FALSE.
     * @return array The decoded JSON output.
     * @throw \OMV\ExecException
     */
    private function getData(bool $all = false): array
    {
        // The `--xall` output also contains the default information.
        if (is_null($this->data) || ($all && !$this->dataAll)) {
            // The `o` flag adds the plain text output to `smartctl.output`.
            // It is used for values that are not available as JSON, e.g.
            // `Power mode is: ACTIVE or IDLE`.
            $this->setData(implode("\n", $this->execSmartctl($all ?
                ["--json=co", "--xall"] : ["--json=co", "--attributes",
                    "--info", "--health", "--log=selftest"])));
            $this->dataAll = $all;
        }
        return $this->data;
    }

    /**
     * Set the S.M.A.R.T. information.
     * @param string $json The `smartctl --json` output.
     * @return void
     * @throw \InvalidArgumentException
     */
    protected function setData(string $json): void
    {
        $data = json_decode($json, true);
        if (!is_array($data)) {
            throw new \InvalidArgumentException(sprintf(
                "Failed to decode the smartctl JSON output of device '%s'.",
                $this->sd->getDeviceFile()
            ));
        }
        $this->data = $data;
        $this->dataAll = false;
        $this->informationCache = null;
    }

    /**
     * Check if the S.M.A.R.T. information is cached.
     * @return boolean Returns TRUE if the S.M.A.R.T. information is
     *   cached, otherwise FALSE.
     */
    public function isCached()
    {
        return !is_null($this->data);
    }

    /**
     * Refresh the cached information.
     * @return void
     */
    public function refresh()
    {
        $all = $this->dataAll;
        $this->data = null;
        $this->getData($all);
    }

    /**
     * Set the `smartctl` `--noCheck` option.
     * @see https://www.smartmontools.org/browser/trunk/smartmontools/smartctl.8.in#n
     * @param string $noCheck The `--nocheck` option, e.g. `never`, `sleep`,
     *   `standby`, `standby,0` or `idle`. Defaults to NULL.
     * @return void
     */
    public function setNoCheck($noCheck = null)
    {
        $this->noCheck = $noCheck;
    }

    /**
     * Get the plain text 'smartctl' command output.
     * @return string The command output.
     */
    public function getExtendedInformation()
    {
        return implode("\n", $this->getData(true)['smartctl']['output'] ?? []);
    }

    /**
     * Get the S.M.A.R.T. attributes data structure.
     * @return array An array of S.M.A.R.T. attributes data.
     */
    public function getAttributes(): array
    {
        $result = [];
        $table = $this->getData()['ata_smart_attributes']['table'] ?? [];
        foreach ($table as $row) {
            $id = intval($row['id']);
            $attrData = [
                "id" => $id,
                "attrname" => $row['name'] ?? "",
                "flags" => trim($row['flags']['string'] ?? ""),
                "value" => intval($row['value'] ?? 0),
                "worst" => intval($row['worst'] ?? 0),
                "threshold" => intval($row['thresh'] ?? 0),
                "whenfailed" => [
                    "now" => "NOW",
                    "past" => "Past"
                ][$row['when_failed'] ?? ""] ?? "-",
                "rawvalue" => strval($row['raw']['string'] ?? ""),
                "description" => $this->attrDesc[$id] ?? "",
                // Additional fields used for the assessment.
                "prefailure" => (true === ($row['flags']['prefailure'] ?? false)),
                "assessment" => self::SMART_ASSESSMENT_BAD_STATUS
            ];
            $this->assessAttribute($attrData);
            $result[] = $attrData;
        }
        return $result;
    }

    private function assessAttribute(&$attrData)
    {
        $attrData['assessment'] = self::SMART_ASSESSMENT_GOOD;
        // The raw value string may contain additional information,
        // e.g. `36 (Min/Max 19/45)`, so use its leading number only.
        $rawValue = intval($attrData['rawvalue']);
        if (true === $attrData['prefailure']) {
            // Check threshold validity. Per ATA specification, thresholds of
            // 0x00 (always-passing) and 0xFE..0xFF (always-failing/vendor-specific)
            // are not relevant for normalized threshold comparison, but bad sector
            // raw counts (attributes 5 and 197) must still be evaluated below.
            if (1 <= $attrData['threshold'] && 0xFD >= $attrData['threshold']) {
                // See https://wiki.ubuntuusers.de/Festplattenstatus
                if ($attrData['value'] <= $attrData['threshold']) {
                    $attrData['assessment'] = self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW;
                    return;
                }
                if ($attrData['worst'] <= $attrData['threshold']) {
                    $attrData['assessment'] = self::SMART_ASSESSMENT_BAD_ATTRIBUTE_IN_THE_PAST;
                    return;
                }
            }
            // Check for bad sectors (Reallocated_Sector_Ct and Current_Pending_Sector).
            if ($attrData['id'] == 5 || $attrData['id'] == 197) {
                if (1 <= $rawValue) {
                    $attrData['assessment'] = self::SMART_ASSESSMENT_BAD_SECTOR;
                    return;
                }
            }
        } else {
            switch ($attrData['id']) {
                case 187: // Reported_Uncorrect
                    // https://www.backblaze.com/blog/hard-drive-smart-stats/
                    // Check number of reads that could not be corrected using
                    // hardware ECC.
                    if (0 < $rawValue) {
                        $attrData['assessment'] = self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW;
                    }
                    break;
            }
        }
    }

    /**
     * Get a specific attribute by ID.
     * @param int $id The attribute ID.
     * @param any $default An optional default value. Defaults to FALSE.
     * @return object|any An object with the requested attribute data,
     *   otherwise the specified default value.
     */
    public function getAttribute($id, $default = false)
    {
        foreach ($this->getAttributes() as $attrv) {
            if ($attrv['id'] == $id) {
                return $attrv;
            }
        }
        return $default;
    }

    /**
     * Get the S.M.A.R.T. Self-test log structure.
     * @return array An array of S.M.A.R.T. self-test logs.
     */
    public function getSelfTestLogs(): array
    {
        $result = [];
        $table = $this->getData()['ata_smart_self_test_log']['standard']['table'] ?? [];
        foreach ($table as $index => $row) {
            $result[] = [
                "num" => $index + 1,
                "description" => $row['type']['string'] ?? "",
                "status" => $row['status']['string'] ?? "",
                "remaining" => $row['status']['remaining_percent'] ?? 0,
                "lifetime" => $row['lifetime_hours'] ?? 0,
                "lbaoffirsterror" => $row['lba'] ?? "-"
            ];
        }
        return $result;
    }

    /**
     * Get the plain text output lines of `smartctl`.
     * @return array The output lines.
     */
    private function getOutputLines(): array
    {
        return $this->getData()['smartctl']['output'] ?? [];
    }

    /**
     * Get various device information.
     * @return array An array of strings.
     */
    public function getInformation(): array
    {
        if (!is_null($this->informationCache)) {
            return $this->informationCache;
        }
        $result = [
            "devicefile" => $this->sd->getDeviceFile(),
            "devicemodel" => "",
            "serialnumber" => "",
            "wwn" => $this->sd->getWorldWideName(),
            "firmwareversion" => "",
            "usercapacity" => ""
        ];
        // Collect the key/value lines of the information and SMART data
        // sections, e.g. `Rotation Rate: 7200 rpm` => `rotationrate`. They
        // are not all available as JSON values, but plugins may use them.
        $targetSections = [
            "=== START OF INFORMATION SECTION ===",
            "=== START OF READ SMART DATA SECTION ===",
            "=== START OF SMART DATA SECTION ==="
        ];
        $sectionFound = false;
        foreach ($this->getOutputLines() as $line) {
            $line = trim($line);
            if (1 === preg_match('/^===.+===$/', $line)) {
                $sectionFound = in_array($line, $targetSections, true);
                continue;
            }
            if ($sectionFound && 1 === preg_match('/^([^:]+):\s+(.+)$/', $line, $matches)) {
                $result[mb_strtolower(str_replace([" ", "-"], "", $matches[1]))] = $matches[2];
            }
        }
        // Prefer the JSON values which do not depend on the smartmontools
        // version and device type, e.g. `Device Model` vs. `Model Number`.
        // SCSI/SAS devices report `scsi_model_name` and `scsi_revision`.
        $data = $this->getData();
        foreach ([
            "devicemodel" => $data['model_name'] ?? $data['scsi_model_name'] ?? null,
            "serialnumber" => $data['serial_number'] ?? null,
            "firmwareversion" => $data['firmware_version'] ?? $data['scsi_revision'] ?? null
        ] as $key => $value) {
            if (!is_null($value)) {
                $result[$key] = strval($value);
            }
        }
        $this->informationCache = $result;
        return $result;
    }

    /**
     * Get the device temperature in °C (value only, no unit).
     * @return string|boolean The temperature value, otherwise FALSE.
     */
    public function getTemperature()
    {
        $temp = $this->getData()['temperature']['current'] ?? null;
        return is_null($temp) ? false : strval($temp);
    }

    /**
     * Get the count of power on/off cycles.
     * @return string|int Returns the count of power on/off cycles, otherwise -1.
     */
    public function getPowerCycleCount()
    {
        $data = $this->getData();
        $value = $data['power_cycle_count'] ??
            $data['scsi_start_stop_cycle_counter']['accumulated_start_stop_cycles'] ?? null;
        return is_null($value) ? -1 : strval($value);
    }

    /**
     * Get the count of hours in power-on state.
     * @return string|int Returns the count of hours in power-on state, otherwise -1.
     */
    public function getPowerOnHours()
    {
        $value = $this->getData()['power_on_time']['hours'] ?? null;
        return is_null($value) ? -1 : strval($value);
    }

    /**
     * Get the overall assessment for the device.
     * @return string Returns the following strings:
     *    <ul>
     *   \li GOOD
     *   \li BAD_ATTRIBUTE_NOW
     *   \li BAD_ATTRIBUTE_IN_THE_PAST
     *   \li BAD_SECTOR
     *   \li BAD_SECTOR_MANY
     *   \li BAD_STATUS
     *   </ul>
     *   or otherwise FALSE.
     */
    public function getOverallStatus()
    {
        $attributes = $this->getAttributes();
        // If the SMART attributes are not present, e.g. NVMe and SAS devices,
        // then evaluate the device health from the SMART data section.
        if (empty($attributes)) {
            // NVMe evaluation is derived from the NVM Express Base Specification
            // (Section 5.14.1.2 "SMART / Health Information Log"):
            // - Level 1 (BAD_STATUS): Self-assessment failed or Critical Warning bitmask > 0
            //   (spare below threshold, temperature, reliability degraded, read-only mode,
            //   or volatile memory backup device failure).
            // - Level 2 (BAD_ATTRIBUTE_NOW): Available spare capacity dropped below the
            //   standardized manufacturer threshold, or percentage used >= 100% (endurance exhausted).
            // - Level 3 (BAD_SECTOR): Media and data integrity errors > 0 (unrecovered ECC/CRC
            //   errors; functional equivalent to bad sectors).
            //
            // SCSI / SAS evaluation is derived from the SCSI Primary Commands (SPC) standard:
            // - Level 1 (BAD_STATUS): Self-assessment failed.
            // - Level 3 (BAD_SECTOR): Grown defect list > 0.
            $data = $this->getData();
            $nvme = $data['nvme_smart_health_information_log'] ?? [];

            // Level 1: SelfAssessmentFailed
            if (true !== ($data['smart_status']['passed'] ?? false) ||
                    0 !== intval($nvme['critical_warning'] ?? 0)) {
                return self::SMART_ASSESSMENT_BAD_STATUS;
            }

            // Level 2: AttributeFailingNow (NVMe spare below threshold or endurance exhausted)
            if (isset($nvme['available_spare'], $nvme['available_spare_threshold']) &&
                    $nvme['available_spare_threshold'] > 0 &&
                    $nvme['available_spare'] < $nvme['available_spare_threshold']) {
                return self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW;
            }
            if (($nvme['percentage_used'] ?? 0) >= 100) {
                return self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW;
            }

            // Level 3: SectorErrors (NVMe media errors or SCSI grown defects)
            if (($nvme['media_errors'] ?? 0) > 0 || ($data['scsi_grown_defect_list'] ?? 0) > 0) {
                return self::SMART_ASSESSMENT_BAD_SECTOR;
            }

            return self::SMART_ASSESSMENT_GOOD;
        }
        // Checks are adapted from libatasmart.
        // See https://web.archive.org/web/20251113085835/http://git.0pointer.net/libatasmart.git
        // Get number of bad sectors and check if any sector attribute is failing now.
        $numSectors = 0;
        $reallocatedSectorBad = false;
        $currentPendingSectorBad = false;
        $attrData = $this->getAttribute(5); // Reallocated_Sector_Ct
        if (is_array($attrData)) {
            $numSectors += intval($attrData['rawvalue']);
            if (self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW === $attrData['assessment']) {
                $reallocatedSectorBad = true;
            }
        }
        $attrData = $this->getAttribute(197); // Current_Pending_Sector
        if (is_array($attrData)) {
            $numSectors += intval($attrData['rawvalue']);
            if (self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW === $attrData['assessment']) {
                $currentPendingSectorBad = true;
            }
        }
        // Following libatasmart (commit df3b96ab): if reallocated or current
        // pending sectors have reached or exceeded the manufacturer threshold,
        // the disk is classified as BAD_SECTOR_MANY.
        if ($reallocatedSectorBad || $currentPendingSectorBad) {
            return self::SMART_ASSESSMENT_BAD_SECTOR_MANY;
        }
        // Check if any of the SMART attributes is bad.
        // Follow the libatasmart severity cascade: an acute failing attribute
        // takes precedence over bad sectors or past threshold excursions:
        // BAD_ATTRIBUTE_NOW > BAD_SECTOR > BAD_ATTRIBUTE_IN_THE_PAST > GOOD
        // Attributes must be scanned completely before returning, as they are
        // ordered by ID rather than severity.
        $hasBadAttributeNow = false;
        $hasBadAttributeInThePast = false;
        foreach ($attributes as $attrk => $attrv) {
            if (self::SMART_ASSESSMENT_BAD_STATUS === $attrv['assessment']) {
                continue;
            }
            if (self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW === $attrv['assessment']) {
                $hasBadAttributeNow = true;
            } elseif (self::SMART_ASSESSMENT_BAD_ATTRIBUTE_IN_THE_PAST === $attrv['assessment']) {
                $hasBadAttributeInThePast = true;
            }
        }
        if ($hasBadAttributeNow) {
            return self::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW;
        }
        // Check if there are any bad sectors at all.
        if ($numSectors > 0) {
            return self::SMART_ASSESSMENT_BAD_SECTOR;
        }
        if ($hasBadAttributeInThePast) {
            return self::SMART_ASSESSMENT_BAD_ATTRIBUTE_IN_THE_PAST;
        }
        // There's really nothing to complain about, so give it a pass.
        return self::SMART_ASSESSMENT_GOOD;
    }

    /**
     * Get the power mode of the device.
     * @return string Returns the power mode, e.g. `ACTIVE`, `STANDBY`,
     *   `IDLE`, `ACTIVE or IDLE`, `UNKNOWN` or `ERROR`.
     * @see https://www.smartmontools.org/browser/trunk/smartmontools/smartctl.8.in#n
     */
    public function getPowerMode(): string
    {
        try {
            $this->getData();
        } catch (\Exception $e) {
            syslog(LOG_ERR, sprintf(
                "Failed to fetch SMART information: %s",
                $e->getMessage()
            ));
            return "ERROR";
        }
        // smartctl does not provide the power mode as JSON value, so
        // check the plain text output, e.g.:
        // Power mode is:    ACTIVE or IDLE
        // Device is in STANDBY mode, exit(2)
        foreach ($this->getOutputLines() as $line) {
            if (1 === preg_match('/^(Power mode (is|was):\s+(?<m1>.+)|' .
                    'Device is in (?<m2>\S+) mode, exit\(\d+\))$/i', trim($line), $matches)) {
                return trim(($matches['m1'] ?? '') ?: $matches['m2']);
            }
        }
        return "UNKNOWN";
    }
}
