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

require_once("openmediavault/functions.inc");

class WebGui extends \OMV\Rpc\ServiceAbstract
{
    /**
     * Get the RPC service name.
     */
    public function getName()
    {
        return "WebGui";
    }

    /**
     * Initialize the RPC service.
     */
    public function initialize()
    {
        $this->registerMethod("getSettings");
        $this->registerMethod("setSettings");
        $this->registerMethod("dismissWelcomeMessage");
        $this->registerMethod("getLocalStorageItems");
        $this->registerMethod("setLocalStorageItem");
        $this->registerMethod("clearLocalStorageItems");
        $this->registerMethod("getAutoLogoutSettings");
    }

    /**
     * Get settings.
     * @param params The method parameters.
     * @param context The context of the caller.
     * @return The requested configuration object.
     */
    public function getSettings($params, $context)
    {
        // Validate the RPC caller context.
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_ADMINISTRATOR
        ]);
        // Get the configuration object.
        $db = \OMV\Config\Database::getInstance();
        $object = $db->get("conf.webadmin");
        return $object->getAssoc();
    }

    /**
     * Set settings.
     * @param params The method parameters.
     * @param context The context of the caller.
     * @return The stored configuration object.
     */
    public function setSettings($params, $context)
    {
        // Validate the RPC caller context.
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_ADMINISTRATOR
        ]);
        // Validate the parameters of the RPC service method.
        $this->validateMethodParams($params, "rpc.webgui.setsettings");
        // Prepare the configuration object.
        $object = new \OMV\Config\ConfigObject("conf.webadmin");
        $object->setAssoc($params);
        // Update the configuration object.
        $db = \OMV\Config\Database::getInstance();
        $db->set($object);
        // Return the configuration object.
        return $object->getAssoc();
    }

    /**
     * Dismiss the welcome message which is displayed at the first log in.
     */
    public function dismissWelcomeMessage($params, $context)
    {
        // Validate the RPC caller context.
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_ADMINISTRATOR
        ]);
        unlink("/var/lib/openmediavault/display_welcome_message");
    }

    /**
     * Get the local storage settings of the current context user.
     * @param params An array containing the following fields:
     *   \em devicetype The device type, e.g. `desktop` or `mobile`.
     * @param context The context of the caller.
     * @return void
     */
    public function getLocalStorageItems($params, $context)
    {
        // Validate the RPC caller context.
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);
        // Validate the parameters of the RPC service method.
        $this->validateMethodParams(
            $params,
            "rpc.webgui.getlocalstorageitems"
        );
        $content = [];
        $maxSize = \OMV\Environment::getInteger(
            "OMV_WEBGUI_LOCALSTORAGE_MAX_SIZE",
            1048576
        );
        $filename = build_path(
            DIRECTORY_SEPARATOR,
            \OMV\Environment::get(
                "OMV_WEBGUI_LOCALSTORAGE_DIR",
                "/var/lib/openmediavault/workbench/localstorage.d"
            ),
            $context["username"]
        );
        $jsonFile = new \OMV\Json\File($filename);
        if ($jsonFile->exists($filename)) {
            $jsonFile->open("r", LOCK_SH);
            // Do not read a file that is larger than allowed, e.g. one
            // that grew before the size was limited. The file is empty
            // if the first call of setLocalStorageItem has been refused.
            $size = $jsonFile->getSize();
            if ((0 < $size) && ($size <= $maxSize)) {
                $content = $jsonFile->read();
            }
            $jsonFile->close();
        }
        return array_value($content, $params['devicetype'], []);
    }

    /**
     * Set the local storage settings of the current context user.
     * @param params An array containing the following fields:
     *   \em devicetype The device type, e.g. `desktop` or `mobile`.
     *   \em key A string containing the name of the key you want to
     *     create/update.
     *   \em value A string containing the value you want to give
     *     the key.
     * @param context The context of the caller.
     * @return void
     */
    public function setLocalStorageItem($params, $context)
    {
        // Validate the RPC caller context.
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);
        // Validate the parameters of the RPC service method.
        $this->validateMethodParams(
            $params,
            "rpc.webgui.setlocalstorageitem"
        );
        $content = [];
        $filename = build_path(
            DIRECTORY_SEPARATOR,
            \OMV\Environment::get(
                "OMV_WEBGUI_LOCALSTORAGE_DIR",
                "/var/lib/openmediavault/workbench/localstorage.d"
            ),
            $context["username"]
        );
        // Limit the size of the stored data. Every user can call this
        // method, the file is written by root and it is read completely
        // on every call.
        $maxSize = \OMV\Environment::getInteger(
            "OMV_WEBGUI_LOCALSTORAGE_MAX_SIZE",
            1048576
        );
        $jsonFile = new \OMV\Json\File($filename);
        $jsonFile->open("c+");
        if ($jsonFile->getSize() > $maxSize) {
            $jsonFile->close();
            throw new \OMV\Exception(
                "The local storage of the user '%s' exceeds the maximum ".
                "size of %d bytes.",
                $context['username'],
                $maxSize
            );
        }
        if (!$jsonFile->isEmpty()) {
            $content = $jsonFile->read();
        }
        $key = sprintf("%s.%s", $params['devicetype'], $params['key']);
        $contentDict = new \OMV\Dictionary($content);
        $contentDict->set($key, $params['value']);
        // Measure the data the same way it is written to the file.
        $data = json_encode_safe($contentDict->getData(), JSON_PRETTY_PRINT);
        if ((false === $data) || (strlen($data) > $maxSize)) {
            $jsonFile->close();
            throw new \OMV\Exception(
                "The local storage of the user '%s' exceeds the maximum ".
                "size of %d bytes.",
                $context['username'],
                $maxSize
            );
        }
        $jsonFile->write($contentDict->getData());
        $jsonFile->close();
        return $params['data'];
    }

    /**
     * Clear the local storage settings of the current context user.
     * @param params An array containing the following fields:
     *   \em devicetype The device type, e.g. `desktop` or `mobile`.
     * @param context The context of the caller.
     * @return void
     */
    public function clearLocalStorageItems($params, $context)
    {
        // Validate the RPC caller context.
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);
        // Validate the parameters of the RPC service method.
        $this->validateMethodParams(
            $params,
            "rpc.webgui.clearlocalstorageitems"
        );
        $maxSize = \OMV\Environment::getInteger(
            "OMV_WEBGUI_LOCALSTORAGE_MAX_SIZE",
            1048576
        );
        $filename = build_path(
            DIRECTORY_SEPARATOR,
            \OMV\Environment::get(
                "OMV_WEBGUI_LOCALSTORAGE_DIR",
                "/var/lib/openmediavault/workbench/localstorage.d"
            ),
            $context["username"]
        );
        $jsonFile = new \OMV\Json\File($filename);
        if ($jsonFile->exists($filename)) {
            $jsonFile->open("c+");
            // Do not read a file that is larger than allowed, remove it.
            if ($jsonFile->getSize() > $maxSize) {
                $jsonFile->unlink();
                return;
            }
            $contentDict = new \OMV\Dictionary(
                $jsonFile->isEmpty() ? [] : $jsonFile->read()
            );
            if ($contentDict->exists($params['devicetype'])) {
                $contentDict->remove($params['devicetype']);
            }
            $jsonFile->write($contentDict->getData());
            $jsonFile->close();
        }
    }

    /**
     * Get the auto-logout settings.
     * @param params The method parameters.
     * @param context The context of the caller.
     * @return The auto-logout settings.
     */
    public function getAutoLogoutSettings($params, $context)
    {
        $db = \OMV\Config\Database::getInstance();
        $object = $db->get("conf.webadmin");
        return [
            "timeout" => $object->get("timeout")
        ];
    }
}
