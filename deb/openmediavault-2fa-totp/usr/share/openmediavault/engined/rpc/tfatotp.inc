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

class TFATotp extends \OMV\Rpc\ServiceAbstract
{
    public function getName()
    {
        return "TFATotp";
    }

    public function initialize()
    {
        $this->registerMutatingMethod("authUser", "UserMgmt", "authUser");
        $this->registerMutatingMethod("verifyChallenge", "UserMgmt", "verifyChallenge");
        $this->registerMethod("getItemList");
        $this->registerMethod("getItem");
        $this->registerMethod("setItem");
        $this->registerMethod("deleteItem");
        $this->registerMethod("getByContext");
        $this->registerMethod("preEnableByContext");
        $this->registerMethod("enableByContext");
        $this->registerMethod("disableByContext");
        $this->registerMethod("forgetDevicesByContext");
    }

    final public function authUser($params, $context, $result)
    {
        if (!$result['authenticated']) {
            return $result;
        }

        if (!$this->isEnabled($result['username'])) {
            return $result;
        }

        if ($this->isTrustedDevice(
            $result['username'],
            array_value($params, "devicetoken", "")
        )) {
            return $result;
        }

        $result['challenge'] = [
            "kind" => "totp",
            // Note, the `username` is only used to display it in the
            // verification dialog. The actual username is determined by
            // the session's pending auth data, so it cannot be tampered
            // with by the client.
            "redirecturl" => sprintf("/tfatotp/%s", $result['username'])
        ];

        return $result;
    }

    final public function verifyChallenge($params, $context, $result)
    {
        $username = $params['username'];
        $challengeResponse = $params['challengeresponse'];

        $result['verified'] = $this->verifyCode($username, $challengeResponse['code']);

        if ($result['verified'] && (true === array_value(
            $challengeResponse,
            "rememberdevice",
            false
        ))) {
            $days = \OMV\Environment::getInteger(
                "OMV_TFATOTP_TRUSTED_DEVICE_DAYS",
                30
            );
            if ($days > 0) {
                $token = bin2hex(random_bytes(32));
                $expires = time() + ($days * 86400);
                try {
                    $this->updateTrustedDevices(function ($devices) use (
                        $username,
                        $token,
                        $expires
                    ) {
                        $devices[] = [
                            "username" => $username,
                            "hash" => hash("sha256", $token),
                            "expires" => $expires
                        ];
                        return $devices;
                    });
                    $result['devicetoken'] = $token;
                    $result['devicetokenexpires'] = $expires;
                } catch (\Exception $e) {
                    // The login must not fail because the device can
                    // not be remembered.
                    syslog(LOG_ERR, sprintf(
                        "Failed to remember the device of user '%s': %s",
                        $username,
                        $e->getMessage()
                    ));
                }
            }
        }

        return $result;
    }

    public function getItemList($params, $context)
    {
        return \OMV\Rpc\Rpc::call("Config", "getlist", [
            "id" => "conf.system.tfatotp",
            ...$params
        ], $context);
    }

    public function getItem($params, $context)
    {
        return \OMV\Rpc\Rpc::call("Config", "get", [
            "id" => "conf.system.tfatotp",
            "uuid" => $params['uuid']
        ], $context);
    }

    public function getByContext($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);

        try {
            $object = $this->getItemByContext($context);
        } catch (\Exception $e) {
            $object = new \OMV\Config\ConfigObject("conf.system.tfatotp");
            $object->set("name", $context['username']);
        }
        $object->remove("secret");

        return $object->getAssoc();
    }

    public function setItem($params, $context)
    {
        return \OMV\Rpc\Rpc::call("Config", "set", [
            "id" => "conf.system.tfatotp",
            "data" => $params
        ], $context);
    }

    public function deleteItem($params, $context)
    {
        $object = $this->getItem($params, $context);
        $this->forgetTrustedDevices($object['name']);
        return \OMV\Rpc\Rpc::call("Config", "delete", [
            "id" => "conf.system.tfatotp",
            "uuid" => $params['uuid']
        ], $context);
    }

    public function preEnableByContext($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);

        try {
            $object = $this->getItemByContext($context);
        } catch (\Exception $e) {
            $object = new \OMV\Config\ConfigObject("conf.system.tfatotp");
            $object->set("name", $context['username']);
        }
        $object->set("secret", \OMV\Totp::generateSecret());

        $prd = new \OMV\ProductInfo();
        $uri = \OMV\Totp::getProvisioningUri(
            $object->get("secret"),
            $object->get("name"),
            $prd->getName()
        );

        $object->add("qrcode", "string", "");
        $object->set("qrcode", \OMV\Totp::generateQrDataUrl($uri));

        return $object->getAssoc();
    }

    public function enableByContext($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);
        $this->validateMethodParams($params, "rpc.tfatotp.enableByContext");

        if (!\OMV\Totp::verifyCode($params['secret'], $params['code'])) {
            throw new \OMV\Exception("Invalid verification code.");
        }

        try {
            $object = $this->getItemByContext($context);
        } catch (\Exception $e) {
            $object = new \OMV\Config\ConfigObject("conf.system.tfatotp");
            $object->set("name", $context['username']);
        }
        // Do not replace the secret of an enabled TOTP configuration.
        // Otherwise the current code that is required to disable it
        // could be bypassed by enabling it again with a new secret.
        if (true === $object->get("enabled")) {
            throw new \OMV\Exception(
                "2FA TOTP is already enabled for this account."
            );
        }
        $object->setFlatAssoc([
            "secret" => $params['secret'],
            "enabled" => true
        ]);
        $this->forgetTrustedDevices($context['username']);

        $db = \OMV\Config\Database::getInstance();
        $db->set($object);

        return $object->getAssoc();
    }

    public function disableByContext($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);
        $this->validateMethodParams($params, "rpc.tfatotp.disableByContext");

        try {
            $object = $this->getItemByContext($context);
        } catch (\Exception $e) {
            throw new \OMV\Exception(
                "2FA TOTP is not configured for this account."
            );
        }

        if (!\OMV\Totp::verifyCode($object->get("secret"), $params['code'])) {
            throw new \OMV\Exception("Invalid verification code.");
        }

        $object->set("enabled", false);
        $object->reset("secret");
        $this->forgetTrustedDevices($context['username']);

        $db = \OMV\Config\Database::getInstance();
        $db->set($object);
    }

    public function forgetDevicesByContext($params, $context)
    {
        $this->validateMethodContext($context, [
            "role" => OMV_ROLE_EVERYONE
        ]);

        $this->forgetTrustedDevices($context['username']);
    }

    /**
     * Check if the token identifies a trusted device of the given user.
     *
     * @param string $username The username.
     * @param string $token    The token stored on the device.
     * @return bool TRUE if the device is trusted, otherwise FALSE.
     */
    private function isTrustedDevice(string $username, string $token): bool
    {
        if (empty($token)) {
            return false;
        }
        $hash = hash("sha256", $token);
        $result = false;
        try {
            $this->updateTrustedDevices(function ($devices) use (
                $username,
                $hash,
                &$result
            ) {
                foreach ($devices as $device) {
                    if (($device['username'] === $username) &&
                            hash_equals($device['hash'], $hash)) {
                        $result = true;
                    }
                }
                return $devices;
            });
        } catch (\Exception $e) {
            // Fail safe: request the verification code if the list of
            // trusted devices can not be read.
            syslog(LOG_ERR, sprintf(
                "Failed to read the trusted devices: %s",
                $e->getMessage()
            ));
            return false;
        }
        return $result;
    }

    /**
     * Forget all trusted devices of the given user.
     *
     * @param string $username The username.
     * @return void
     */
    private function forgetTrustedDevices(string $username): void
    {
        $this->updateTrustedDevices(function ($devices) use ($username) {
            return array_filter($devices, function ($device) use ($username) {
                return $device['username'] !== $username;
            });
        });
    }

    /**
     * Modify the list of trusted devices. Expired devices are removed.
     *
     * @param callable $callback The function that gets and returns the
     *   list of trusted devices.
     * @return void
     */
    private function updateTrustedDevices(callable $callback): void
    {
        $filename = \OMV\Environment::get(
            "OMV_TFATOTP_TRUSTED_DEVICES_FILE",
            "/var/lib/openmediavault/tfatotp-trusted-devices.json"
        );
        $jsonFile = new \OMV\Json\File($filename);
        $jsonFile->open("c+");
        chmod($filename, 0600);
        $devices = $jsonFile->isEmpty() ? [] : $jsonFile->read();
        $devices = array_filter($devices, function ($device) {
            return $device['expires'] > time();
        });
        $jsonFile->write(array_values($callback($devices)));
        $jsonFile->close();
    }

    /**
     * Check if a user has TOTP 2FA enabled.
     *
     * @param string $username The username to check.
     * @return bool TRUE if the user has 2FA enabled, FALSE otherwise.
     * @see verifyCode()
     */
    private function isEnabled(string $username): bool
    {
        try {
            $db = \OMV\Config\Database::getInstance();
            $object = $db->getByFilter("conf.system.tfatotp", [
                'operator' => 'stringEquals',
                'arg0' => 'name',
                'arg1' => $username,
            ], 1);
            return $object->get("enabled");
        } catch (\Exception $e) {
            return false;
        }
    }

    /**
     * Verify a TOTP code for the given user.
     *
     * @param string $username The username.
     * @param string $code     The 6-digit TOTP code to verify.
     * @return bool TRUE if the code is valid, FALSE otherwise.
     * @see \OMV\Totp::verifyCode()
     */
    private function verifyCode(string $username, string $code): bool
    {
        try {
            $db = \OMV\Config\Database::getInstance();
            $object = $db->getByFilter("conf.system.tfatotp", [
                'operator' => 'stringEquals',
                'arg0' => 'name',
                'arg1' => $username,
            ], 1);
            $secret = $object->get("secret");
            if (empty($secret)) {
                return false;
            }
            return \OMV\Totp::verifyCode($secret, $code);
        } catch (\Exception $e) {
            return false;
        }
    }

    private function getItemByContext($context)
    {
        $db = \OMV\Config\Database::getInstance();
        return $db->getByFilter("conf.system.tfatotp", [
            'operator' => 'stringEquals',
            'arg0' => 'name',
            'arg1' => $context['username'],
        ], 1);
    }
}
