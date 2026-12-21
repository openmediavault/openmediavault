#!/usr/bin/phpunit -c/etc/openmediavault
<?php

/**
 * This file is part of OpenMediaVault.
 *
 * @license   https://www.gnu.org/licenses/gpl.html GPL Version 3
 * @author    Yuta Kawada <yuta_kawada@outlook.jp>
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
require_once("openmediavault/globals.inc");
require_once("openmediavault/functions.inc");
require_once(__DIR__ . "/../../../../../var/www/openmediavault/rpc/session.inc");

class test_openmediavault_rpc_session extends \PHPUnit\Framework\TestCase
{
    private function filter(string $text, string $url): array
    {
        return \OMVRpcServiceSession::filterLoginMethods([
            ["text" => $text, "url" => $url]
        ]);
    }

    public function test_filter_login_methods_valid()
    {
        $this->assertEquals(
            [["text" => "Single Sign-On", "url" => "/oidc-login.php"]],
            $this->filter("Single Sign-On", "/oidc-login.php")
        );
        $this->assertCount(1, $this->filter("SSO", "/login?a=1&b=2"));
        $this->assertCount(1, $this->filter("Anmelden über Übersicht", "/x"));
    }

    public function test_filter_login_methods_invalid_url()
    {
        foreach ([
            "https://evil.example.com/",
            "//evil.example.com/",
            "/\\evil.example.com/",
            "javascript:alert(1)",
            "login.php",
            "/a b",
            ""
        ] as $url) {
            $this->assertEmpty($this->filter("SSO", $url), $url);
        }
    }

    public function test_filter_login_methods_invalid_text()
    {
        foreach ([
            "",
            "{{ 7 * 7 }}",
            "{% if true %}x{% endif %}",
            "a\nb",
            str_repeat("a", 65)
        ] as $text) {
            $this->assertEmpty($this->filter($text, "/x"), $text);
        }
    }

    public function test_filter_login_methods_strips_unknown_fields()
    {
        $this->assertEquals(
            [["text" => "A", "url" => "/a"]],
            \OMVRpcServiceSession::filterLoginMethods([
                ["text" => "A", "url" => "/a", "onclick" => "x"],
                "foo",
                ["text" => "B"],
                ["url" => "/c"]
            ])
        );
    }
}
