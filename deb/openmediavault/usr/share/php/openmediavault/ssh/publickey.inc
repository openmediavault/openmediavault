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

namespace OMV\Ssh;

class TmpKeyFile extends \OMV\System\TmpFile
{
    public function __construct()
    {
        parent::__construct();
        chmod($this->getFileName(), 0600);
    }
}

class PublicKey
{
    private $data = '';

    public function __construct(string $data)
    {
        $this->data = $data;
    }

    // https://datatracker.ietf.org/doc/html/rfc4716
    public static function isRfc4716(string $data): bool
    {
        if (!preg_match(
            '/^---- BEGIN SSH2 PUBLIC KEY ----(\n|\r|\f)(.+)'.
                '(\n|\r|\f)---- END SSH2 PUBLIC KEY ----$/sm',
            $data
        )) {
            return false;
        }
        return true;
    }

    // https://datatracker.ietf.org/doc/html/rfc4253#section-6.6
    public static function isOpenSSH(string $data): bool
    {
        // Format: <algorithm> <key> <comment>
        if (!preg_match(
            '/^(sk-(ssh-ed25519|ecdsa-sha2-nistp256)@openssh\.com|ssh-(rsa|ed25519)|ecdsa-sha2-nistp(256|384|521)) AAAA[0-9A-Za-z+\/]+[=]{0,3}\s*(.+)*$/',
            $data
        )) {
            return false;
        }
        return true;
    }

    public function toRfc4716(): string
    {
        if (self::isRfc4716($this->data)) {
            return $this->data;
        }
        $keyFile = new TmpKeyFile();
        $keyFile->write($this->data);
        $cmdArgs = [];
        $cmdArgs[] = "-e";
        $cmdArgs[] = "-m RFC4716";
        $cmdArgs[] = sprintf("-f %s", escapeshellarg(
            $keyFile->getFileName()
        ));
        $cmd = new \OMV\System\Process("ssh-keygen", $cmdArgs);
        $cmd->setRedirect2to1();
        $cmd->execute($output);
        return implode("\n", $output);
    }

    public function toOpenSSH(): string
    {
        if (self::isOpenSSH($this->data)) {
            return $this->data;
        }
        $keyFile = new TmpKeyFile();
        $keyFile->write($this->data);
        $cmdArgs = [];
        $cmdArgs[] = "-i";
        $cmdArgs[] = sprintf("-f %s", escapeshellarg(
            $keyFile->getFileName()
        ));
        $cmd = new \OMV\System\Process("ssh-keygen", $cmdArgs);
        $cmd->setRedirect2to1();
        return $cmd->execute();
    }
}
