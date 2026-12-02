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

class test_openmediavault_exception extends \PHPUnit\Framework\TestCase
{
    public function test_format()
    {
        $e = new \OMV\Exception("Value '%s' with code %d", "foo", 5);
        $this->assertEquals("Value 'foo' with code 5", $e->getMessage());
        $this->assertEquals(0, $e->getCode());
    }

    public function test_code()
    {
        $e = new \OMV\Exception(10, "Value '%s'", "foo");
        $this->assertEquals("Value 'foo'", $e->getMessage());
        $this->assertEquals(10, $e->getCode());
    }

    public function test_preformatted_message_with_percent()
    {
        $e = new \OMV\Exception(sprintf("Value '%s'", "Photos 100%t"));
        $this->assertEquals("Value 'Photos 100%t'", $e->getMessage());
    }

    public function test_trace_exception_with_percent()
    {
        $e = new \OMV\Rpc\TraceException("Value 'Photos 100%t'", 3);
        $this->assertEquals("Value 'Photos 100%t'", $e->getMessage());
    }
}
