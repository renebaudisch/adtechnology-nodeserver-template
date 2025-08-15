const rateLimit = require('express-rate-limit');
const path = require('path');
const os = require('os');
const fs = require('fs');
const cwd = process.cwd();
const sanitize = require("./localModules/sanitize");

const app = {
    accounts: {},
    freeRoutes: [],
    getCredentials: async () => {
        for (const key of Object.keys(app.secretMap)) {
            app.accounts[key] = JSON.parse((await app.getSecret(app.secretMap[key])).SecretString);
        }
        return Promise.resolve();
    },
    getSecret: async (name) => {
        const {SecretsManagerClient, GetSecretValueCommand} = require("@aws-sdk/client-secrets-manager");
        const client = new SecretsManagerClient({
            region: "eu-central-1",
        });
        return client.send(new GetSecretValueCommand({
                SecretId: name
            })
        );
    },
    startServer: () => {
        const express = require('express');
        const helmet = require("helmet");
        const csrf = require("csurf");
        const cookieParser = require('cookie-parser');

        // Define rate limit rules
        const limiter = rateLimit({
            windowMs: 5 * 60 * 1000, // 5 minute
            max: 1000, // Limit each IP to 1000 requests per windowMs
            message: "Too many requests from this IP, please try again later."
        });

        const server = express();

        server.use(helmet());
        server.use(express.json({
            verify: (req, res, buf, encoding) => {
                if (buf?.length) {
                    req.rawBody = buf.toString(encoding || "utf8");
                }
            },
            limit: '15mb'
        }));
        server.use(express.urlencoded({
            verify: (req, res, buf, encoding) => {
                if (buf?.length) {
                    req.rawBody = buf.toString(encoding || 'utf8');
                }
            },
            limit: "15mb",
            parameterLimit: 5000,
            extended: true
        }));

        server.set('trust proxy', 'loopback');
        server.use(limiter);

        server.use(csrf({
            cookie: {
                sameSite: "None",
                secure: true
            }
        }));

        server.use((req, res, next) => {
            if (!app.freeRoutes.includes(sanitize.path(req.path))) {
                const token = req.csrfToken();
                res.cookie('XSRF-TOKEN', token, {
                    httpOnly: true,
                    sameSite: "none",
                    secure: true
                });
                res.setHeader('Access-Control-Expose-Headers', 'X-xsrf');
                res.setHeader("X-XSRF", token);
            }
            next();
        });
        server.use(cookieParser());

        server.use((req, res, next) => {
            const allowedOrigins = ['https://adtechnology.axelspringer.com', 'https://reports.asadcdn.com', 'http://localhost'],
                requestOrigin = req.header('origin') || req.header('X-Forwarded-For') || req.headers.origin;

            if (allowedOrigins.includes(requestOrigin)) {
                res.setHeader('Access-Control-Allow-Origin', requestOrigin);
            }
            res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS, PATCH, PUT, DELETE');
            res.setHeader('Access-Control-Allow-Headers', 'X-Requested-With,content-type,xsrf-token');
            res.setHeader('Access-Control-Allow-Credentials', 'true');

            if (req.method === 'OPTIONS') {
                res.sendStatus(200);
                return;
            }

            const todayString = (new Date().getFullYear()) + ('0' + (new Date().getMonth() + 1)).slice(-2) + ('0' + (new Date().getDate())).slice(-2);
            if (!fs.existsSync(cwd + '/log/' + todayString)) {
                fs.mkdirSync(cwd + '/log/' + todayString, {
                    recursive: true
                });
            }

            const route = sanitize.path(req.path);
            if (req.url.match(/\/ekg$/)) {
                res.status(200);
                res.end();
            } else if (app.freeRoutes.includes(route)) {
                next();
            } else {

                let anToken = req?.cookies?.anToken || req?.session?.anToken;
                if (anToken === undefined) {
                    res.status(401);
                    res.end();
                    return;
                }

                next();
            }
        });

        server.listen(/_beta/.test(cwd) ? app.betaport : app.port);
        console.log("Server running on http://localhost:" + (/_beta/.test(cwd) ? app.betaport : app.port));
    },
    init: async () => {
        await app.getCredentials();

        app.tempDir = path.join(os.tmpdir(), "app");
        if (!fs.existsSync(app.tempDir)) {
            fs.mkdirSync(app.tempDir);
        }

        app.startServer();
    }, ...require('./package.json').appConfig
}

app.init().catch();
