#!/usr/bin/phpunit -c/etc/openmediavault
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
require_once("openmediavault/autoloader.inc");
require_once("openmediavault/functions.inc");

class StorageDeviceStub
{
    private $deviceFile;
    private $wwn;

    public function __construct(
        string $deviceFile = "/dev/sda",
        string $wwn = ""
    ) {
        $this->deviceFile = $deviceFile;
        $this->wwn = $wwn;
    }

    public function assertHasSmartSupport(): void
    {
    }

    public function getDeviceFile(): string
    {
        return $this->deviceFile;
    }

    public function getWorldWideName(): string
    {
        return $this->wwn;
    }

    public function getSmartDeviceType(): string
    {
        return "";
    }

    public function getSize(): int
    {
        return 1000000000000;
    }
}

class FakeSmartInformation extends \OMV\System\Storage\SmartInformation
{
    public function __construct(
        array $data,
        string $deviceFile = "/dev/sda",
        string $wwn = ""
    ) {
        parent::__construct(new StorageDeviceStub($deviceFile, $wwn));
        $this->setData(json_encode($data));
    }

    public function setJsonData(array $data): void
    {
        $this->setData(json_encode($data));
    }
}

class test_openmediavault_system_storage_smartinformation extends \PHPUnit\Framework\TestCase
{
    private function attr(
        int $id,
        string $name,
        string $flags,
        bool $prefailure,
        int $value,
        int $worst,
        int $thresh,
        string $whenFailed,
        string $raw
    ): array {
        return [
            "id" => $id,
            "name" => $name,
            "value" => $value,
            "worst" => $worst,
            "thresh" => $thresh,
            "when_failed" => $whenFailed,
            "flags" => ["string" => $flags . " ", "prefailure" => $prefailure],
            "raw" => ["value" => intval($raw), "string" => $raw]
        ];
    }

    private function ata(array $attributes): array
    {
        return [
            "smart_status" => ["passed" => true],
            "ata_smart_attributes" => ["revision" => 16, "table" => $attributes]
        ];
    }

    private function getAtaOutput(): array
    {
        return [
            "smartctl" => [
                "version" => [7, 4],
                "exit_status" => 0,
                "output" => [
                    "=== START OF INFORMATION SECTION ===",
                    "Model Family:     Western Digital Gold",
                    "Device Model:     WDC WD8004FRYZ-01VAEB0",
                    "Serial Number:    VGK6VV1G",
                    "Firmware Version: 01.01H01",
                    "User Capacity:    8,001,563,222,016 bytes [8.00 TB]",
                    "Rotation Rate:    7200 rpm",
                    "Power mode is:    ACTIVE or IDLE",
                    "",
                    "=== START OF READ SMART DATA SECTION ===",
                    "SMART overall-health self-assessment test result: PASSED"
                ]
            ],
            "model_family" => "Western Digital Gold",
            "model_name" => "WDC WD8004FRYZ-01VAEB0",
            "serial_number" => "VGK6VV1G",
            "firmware_version" => "01.01H01",
            "user_capacity" => ["blocks" => 15628053168, "bytes" => 8001563222016],
            "smart_status" => ["passed" => true],
            "ata_smart_attributes" => [
                "revision" => 16,
                "table" => [
                    $this->attr(5, "Reallocated_Sector_Ct", "PO--CK", true, 100, 100, 5, "", "0"),
                    $this->attr(9, "Power_On_Hours", "-O--C-", false, 99, 99, 0, "", "12466"),
                    $this->attr(12, "Power_Cycle_Count", "-O--CK", false, 100, 100, 0, "", "211"),
                    $this->attr(194, "Temperature_Celsius", "-O----", false, 96, 96, 0, "", "62 (Min/Max 5/62)"),
                    $this->attr(197, "Current_Pending_Sector", "-O--C-", false, 100, 100, 0, "", "0")
                ]
            ],
            "power_on_time" => ["hours" => 12466],
            "power_cycle_count" => 211,
            "temperature" => ["current" => 62],
            "ata_smart_self_test_log" => [
                "standard" => [
                    "revision" => 1,
                    "table" => [
                        [
                            "type" => ["value" => 1, "string" => "Short offline"],
                            "status" => ["value" => 0, "string" => "Completed without error", "passed" => true],
                            "lifetime_hours" => 12440
                        ],
                        [
                            "type" => ["value" => 2, "string" => "Extended offline"],
                            "status" => ["value" => 121, "string" => "Completed: read failure",
                                "remaining_percent" => 90, "passed" => false],
                            "lifetime_hours" => 670,
                            "lba" => 57217755
                        ]
                    ],
                    "count" => 2
                ]
            ]
        ];
    }

    private function getNvmeOutput(): array
    {
        return [
            "model_name" => "Samsung SSD 960 PRO 1TB",
            "serial_number" => "S3EVNX0J603076T",
            "firmware_version" => "2B6QCXP7",
            "user_capacity" => ["blocks" => 2000409264, "bytes" => 1024209543168],
            "smart_status" => ["passed" => true, "nvme" => ["value" => 0]],
            "nvme_smart_health_information_log" => [
                "critical_warning" => 0,
                "temperature" => 36,
                "available_spare" => 100,
                "available_spare_threshold" => 10,
                "percentage_used" => 7,
                "power_cycles" => 31,
                "power_on_hours" => 29685,
                "media_errors" => 0
            ],
            "temperature" => ["current" => 36],
            "power_cycle_count" => 31,
            "power_on_time" => ["hours" => 29685]
        ];
    }

    private function getSasOutput(): array
    {
        return [
            "smartctl" => ["output" => [
                "=== START OF INFORMATION SECTION ===",
                "Vendor:               HITACHI",
                "Product:              H106060SDSUN600G",
                "Revision:             A4C0",
                "User Capacity:        600,127,266,816 bytes [600 GB]"
            ]],
            "scsi_vendor" => "HITACHI",
            "scsi_product" => "H106060SDSUN600G",
            "scsi_model_name" => "HITACHI H106060SDSUN600G",
            "scsi_revision" => "A4C0",
            "user_capacity" => ["blocks" => 1172123568, "bytes" => 600127266816],
            "serial_number" => "001650PKNPTD        PZHKNPTD",
            "smart_status" => ["passed" => true],
            "temperature" => ["current" => 28, "drive_trip" => 85],
            "power_on_time" => ["hours" => 55120, "minutes" => 47],
            "scsi_start_stop_cycle_counter" => [
                "specified_cycle_count_over_device_lifetime" => 50000,
                "accumulated_start_stop_cycles" => 34
            ],
            "scsi_grown_defect_list" => 0
        ];
    }

    private function assertStatus(string $expected, array $data): void
    {
        $this->assertSame($expected, (new FakeSmartInformation($data))->getOverallStatus());
    }

    public function testAtaInformation(): void
    {
        $info = (new FakeSmartInformation($this->getAtaOutput()))->getInformation();
        $this->assertSame("WDC WD8004FRYZ-01VAEB0", $info['devicemodel']);
        $this->assertSame("Western Digital Gold", $info['modelfamily']);
        $this->assertSame("VGK6VV1G", $info['serialnumber']);
        $this->assertSame("01.01H01", $info['firmwareversion']);
        $this->assertSame("8,001,563,222,016 bytes [8.00 TB]", $info['usercapacity']);
        $this->assertSame("7200 rpm", $info['rotationrate']);
        $this->assertSame("/dev/sda", $info['devicefile']);
    }

    public function testInformationIsCached(): void
    {
        $si = new FakeSmartInformation($this->getAtaOutput());
        $info = $si->getInformation();
        $this->assertSame($info, $si->getInformation());
        $this->assertTrue($si->isCached());
        // New data must invalidate the cached information.
        $si->setJsonData($this->getNvmeOutput());
        $this->assertNotSame(
            $info['devicemodel'],
            $si->getInformation()['devicemodel']
        );
    }

    public function testAtaAttributes(): void
    {
        $attrs = (new FakeSmartInformation($this->getAtaOutput()))->getAttributes();
        $this->assertCount(5, $attrs);
        $this->assertSame([
            "id" => 194,
            "attrname" => "Temperature_Celsius",
            "flags" => "-O----",
            "value" => 96,
            "worst" => 96,
            "threshold" => 0,
            "whenfailed" => "-",
            "rawvalue" => "62 (Min/Max 5/62)",
            "description" => "Current internal temperature of the drive",
            "prefailure" => false,
            "assessment" => \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_GOOD
        ], $attrs[3]);
    }

    public function testAtaSelfTestLogs(): void
    {
        $logs = (new FakeSmartInformation($this->getAtaOutput()))->getSelfTestLogs();
        $this->assertCount(2, $logs);
        $this->assertSame([
            "num" => 2,
            "description" => "Extended offline",
            "status" => "Completed: read failure",
            "remaining" => 90,
            "lifetime" => 670,
            "lbaoffirsterror" => 57217755
        ], $logs[1]);
        $this->assertSame(0, $logs[0]['remaining']);
        $this->assertSame("-", $logs[0]['lbaoffirsterror']);
    }

    public function testAtaCounters(): void
    {
        $si = new FakeSmartInformation($this->getAtaOutput());
        $this->assertSame("62", $si->getTemperature());
        $this->assertSame("211", $si->getPowerCycleCount());
        $this->assertSame("12466", $si->getPowerOnHours());
        $this->assertSame(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_GOOD,
            $si->getOverallStatus()
        );
    }

    public function testAtaPowerMode(): void
    {
        $this->assertSame(
            "ACTIVE or IDLE",
            (new FakeSmartInformation($this->getAtaOutput()))->getPowerMode()
        );
    }

    public function testPowerModeStandby(): void
    {
        $si = new FakeSmartInformation(["smartctl" => ["output" => [
            "Device is in STANDBY mode, exit(2)"
        ]]]);
        $this->assertSame("STANDBY", $si->getPowerMode());
        $this->assertFalse($si->getTemperature());
    }

    public function testPowerModeUnknownWhenNotPresent(): void
    {
        $this->assertSame(
            "UNKNOWN",
            (new FakeSmartInformation($this->getNvmeOutput()))->getPowerMode()
        );
    }

    public function testNvme(): void
    {
        $si = new FakeSmartInformation(
            $this->getNvmeOutput(),
            "/dev/disk/by-path/pci-0000:02:00.0-nvme-1",
            "eui.0025385671b068e7"
        );
        $info = $si->getInformation();
        $this->assertSame("Samsung SSD 960 PRO 1TB", $info['devicemodel']);
        $this->assertSame("S3EVNX0J603076T", $info['serialnumber']);
        $this->assertSame("2B6QCXP7", $info['firmwareversion']);
        $this->assertSame("eui.0025385671b068e7", $info['wwn']);
        $this->assertSame("36", $si->getTemperature());
        $this->assertSame("31", $si->getPowerCycleCount());
        $this->assertSame("29685", $si->getPowerOnHours());
        $this->assertSame([], $si->getAttributes());
        $this->assertSame([], $si->getSelfTestLogs());
        $this->assertSame(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_GOOD,
            $si->getOverallStatus()
        );
    }

    public function testSas(): void
    {
        $si = new FakeSmartInformation($this->getSasOutput());
        $info = $si->getInformation();
        $this->assertSame("HITACHI H106060SDSUN600G", $info['devicemodel']);
        $this->assertSame("A4C0", $info['firmwareversion']);
        $this->assertSame("600,127,266,816 bytes [600 GB]", $info['usercapacity']);
        $this->assertSame("HITACHI", $info['vendor']);
        $this->assertSame("28", $si->getTemperature());
        $this->assertSame("34", $si->getPowerCycleCount());
        $this->assertSame("55120", $si->getPowerOnHours());
        $this->assertSame(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_GOOD,
            $si->getOverallStatus()
        );
    }

    public function testMissingValues(): void
    {
        $si = new FakeSmartInformation([]);
        $this->assertFalse($si->getTemperature());
        $this->assertSame(-1, $si->getPowerCycleCount());
        $this->assertSame(-1, $si->getPowerOnHours());
        $this->assertSame("", $si->getInformation()['devicemodel']);
        $this->assertSame(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_STATUS,
            $si->getOverallStatus()
        );
    }

    public function testInvalidJsonThrows(): void
    {
        $this->expectException(\InvalidArgumentException::class);
        new class (new StorageDeviceStub()) extends \OMV\System\Storage\SmartInformation {
            public function __construct($sd)
            {
                parent::__construct($sd);
                $this->setData("smartctl: not json");
            }
        };
    }

    public function testAtaSeverityPriorityFailingNowOverInThePast(): void
    {
        $this->assertStatus(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW,
            $this->ata([
                $this->attr(1, "Raw_Read_Error_Rate", "POSR-K", true, 100, 40, 51, "past", "0"),
                $this->attr(5, "Reallocated_Sector_Ct", "PO--CK", true, 252, 252, 10, "", "0"),
                $this->attr(7, "Seek_Error_Rate", "POSR-K", true, 1, 1, 5, "now", "100")
            ])
        );
    }

    public function testAtaWhenFailed(): void
    {
        $attrs = (new FakeSmartInformation($this->ata([
            $this->attr(1, "Raw_Read_Error_Rate", "POSR-K", true, 100, 40, 51, "past", "0"),
            $this->attr(7, "Seek_Error_Rate", "POSR-K", true, 1, 1, 5, "now", "100")
        ])))->getAttributes();
        $this->assertSame("Past", $attrs[0]['whenfailed']);
        $this->assertSame(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_ATTRIBUTE_IN_THE_PAST,
            $attrs[0]['assessment']
        );
        $this->assertSame("NOW", $attrs[1]['whenfailed']);
    }

    public function testAtaZeroThresholdNotFlaggedAsFailing(): void
    {
        $data = $this->ata([$this->attr(9, "Power_On_Hours", "PO--CK", true, 100, 100, 0, "", "12345")]);
        $this->assertStatus(\OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_GOOD, $data);
        $this->assertSame(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_GOOD,
            (new FakeSmartInformation($data))->getAttributes()[0]['assessment']
        );
    }

    public function testAtaReportedUncorrect(): void
    {
        $this->assertStatus(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW,
            $this->ata([$this->attr(187, "Reported_Uncorrect", "-O--CK", false, 100, 100, 0, "", "3")])
        );
    }

    public function testNvmeCriticalWarningTriggersBadStatus(): void
    {
        $data = $this->getNvmeOutput();
        $data['nvme_smart_health_information_log']['critical_warning'] = 8;
        $this->assertStatus(\OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_STATUS, $data);
    }

    public function testFailedSelfAssessmentTriggersBadStatus(): void
    {
        $data = $this->getSasOutput();
        $data['smart_status']['passed'] = false;
        $this->assertStatus(\OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_STATUS, $data);
    }

    public function testNvmeAvailableSpareBelowThreshold(): void
    {
        $data = $this->getNvmeOutput();
        $data['nvme_smart_health_information_log']['available_spare'] = 5;
        $this->assertStatus(\OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW, $data);
    }

    public function testNvmePercentageUsedExhausted(): void
    {
        $data = $this->getNvmeOutput();
        $data['nvme_smart_health_information_log']['percentage_used'] = 105;
        $this->assertStatus(\OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_ATTRIBUTE_NOW, $data);
    }

    public function testNvmeMediaErrorsTriggersBadSector(): void
    {
        $data = $this->getNvmeOutput();
        $data['nvme_smart_health_information_log']['media_errors'] = 12;
        $this->assertStatus(\OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_SECTOR, $data);
    }

    public function testScsiGrownDefectListTriggersBadSector(): void
    {
        $data = $this->getSasOutput();
        $data['scsi_grown_defect_list'] = 4;
        $this->assertStatus(\OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_SECTOR, $data);
    }

    public function testAtaFewBadSectors(): void
    {
        $this->assertStatus(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_SECTOR,
            $this->ata([$this->attr(5, "Reallocated_Sector_Ct", "PO--CK", true, 100, 100, 5, "", "5")])
        );
    }

    public function testAtaBadSectorMany(): void
    {
        // Following libatasmart upstream commit df3b96ab: when Reallocated_Sector_Ct
        // reaches or exceeds its manufacturer threshold (VALUE <= THRESH, FAILING_NOW),
        // the assessment is BAD_SECTOR_MANY.
        $this->assertStatus(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_SECTOR_MANY,
            $this->ata([$this->attr(5, "Reallocated_Sector_Ct", "PO--CK", true, 1, 1, 5, "now", "35000")])
        );
    }

    public function testAtaHighBadSectorCountWithoutThresholdBreach(): void
    {
        // High raw sector count that has not breached the manufacturer threshold
        // returns BAD_SECTOR (not BAD_SECTOR_MANY).
        $this->assertStatus(
            \OMV\System\Storage\SmartInformation::SMART_ASSESSMENT_BAD_SECTOR,
            $this->ata([$this->attr(5, "Reallocated_Sector_Ct", "PO--CK", true, 100, 100, 5, "", "35000")])
        );
    }
}
