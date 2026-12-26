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
try {
    require_once("openmediavault/autoloader.inc");
    require_once("openmediavault/env.inc");
    require_once("openmediavault/functions.inc");

    // Only accept requests with the content type `application/json`.
    // A cross-origin request can only set it via a CORS preflight, which
    // is not answered, so other pages (e.g. a web app on another port of
    // this host, which receives the session cookie) can not trigger RPCs
    // via forms or `text/plain` requests.
    // GET requests are needed for the RRD graphs (`<img>` tags) and can not
    // set the content type. Reject them if the browser reports that they
    // were not initiated by the web UI itself.
    if ("GET" === array_value($_SERVER, "REQUEST_METHOD", "")) {
        // shortcut: clients without `Sec-Fetch-Site` (old browsers, curl)
        // are not checked, they do not send the session cookie cross-site.
        $fetchSite = array_value($_SERVER, "HTTP_SEC_FETCH_SITE", "same-origin");
        if (!in_array($fetchSite, ["same-origin", "none"])) {
            throw new \OMV\HttpErrorException(
                403,
                "Cross-site requests are not allowed."
            );
        }
    } else {
        $contentType = strtolower(trim(explode(
            ";",
            array_value($_SERVER, "CONTENT_TYPE", "")
        )[0]));
        if ("application/json" !== $contentType) {
            throw new \OMV\HttpErrorException(
                415,
                "The content type must be 'application/json'."
            );
        }
    }

    function exception_error_handler(
        $errno,
        $errstr,
        $errfile,
        $errline
    ) {
        switch ($errno) {
            case E_STRICT:
                break;
            default:
                throw new \ErrorException(
                    $errstr,
                    0,
                    $errno,
                    $errfile,
                    $errline
                );
                break;
        }
    }
    set_error_handler("exception_error_handler");

    $session = &\OMV\Session::getInstance();
    $session->start();
    $session->validate();
    // Do not update last access time.
    //$session->updateLastAccess();

    $server = new \OMV\Rpc\Proxy\Download();
    $server->handle();
} catch (\Exception $e) {
    header("Content-Type: application/json");
    http_response_code(($e instanceof \OMV\BaseException) ?
        $e->getHttpStatusCode() : 500);
    print json_encode_safe([
        "response" => null,
        "error" => [
            "code" => $e->getCode(),
            "message" => $e->getMessage(),
            "trace" => $e->__toString()
        ]
    ]);
} finally {
    if (isset($server)) {
        $server->cleanup();
    }
}
