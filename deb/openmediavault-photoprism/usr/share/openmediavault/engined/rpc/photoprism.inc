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

namespace Engined\Rpc;

class OMVRpcServicePhotoPrism extends \OMV\Rpc\ServiceAbstract
{
    public function getName()
    {
        return "PhotoPrism";
    }

    public function initialize()
    {
        $this->registerMethod("get");
        $this->registerMethod("set");
    }

    public function get($params, $context)
    {
        return \OMV\Rpc\Rpc::call("Config", "get", [
            "id" => "conf.service.photoprism"
        ], $context);
    }

    public function set($params, $context)
    {
        // Podman volume specifications use the colon as field separator.
        // Skip disabled services, otherwise they could not be stopped
        // while the path is invalid.
        foreach (["appdata_sharedfolderref", "originals_sharedfolderref", "import_sharedfolderref"] as $key) {
            if (empty($params['enable']) || empty($params[$key])) {
                continue;
            }
            $path = \OMV\Rpc\Rpc::call("ShareMgmt", "getPath", [
                "uuid" => $params[$key]
            ], $context);
            if (false !== strpos($path, ":")) {
                throw new \OMV\Exception(
                    "The path '%s' contains a colon, which is not supported.",
                    $path
                );
            }
        }
        return \OMV\Rpc\Rpc::call("Config", "set", [
            "id" => "conf.service.photoprism",
            "data" => $params
        ], $context);
    }
}
