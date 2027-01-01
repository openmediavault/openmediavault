#!/usr/bin/phpunit -c/etc/openmediavault
<?php

/**
 * This file is part of OpenMediaVault.
 *
 * @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
 * @author    Volker Theile <volker.theile@openmediavault.org>
 * @copyright Copyright (c) 2009-2027 Volker Theile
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

class test_openmediavault_system_cpu extends \PHPUnit\Framework\TestCase
{
    public function testBusyTicks1(): void
    {
        $stat = [ "total" => 1000, "idle" => 700, "iowait" => 50 ];
        $this->assertEquals(250, \OMV\System\Cpu::busyTicks($stat));
    }

    public function testBusyTicks2(): void
    {
        $stat = [ "total" => 1000, "idle" => 1000, "iowait" => 0 ];
        $this->assertEquals(0, \OMV\System\Cpu::busyTicks($stat));
    }

    public function testStats(): void
    {
        $stat = \OMV\System\Cpu::stats();
        $this->assertGreaterThan(0, $stat['total']);
        $this->assertGreaterThanOrEqual(0, \OMV\System\Cpu::busyTicks($stat));
    }
}
