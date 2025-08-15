const {normalize} = require("node:path");
const sanitizeHtml = require('sanitize-html');

const sanitize = {
    code: (input) => {
        return sanitizeHtml(input);
    },
    path: (input) => {
        return normalize(input).replace(/^(\.\.(\/|\\|$))+/, '');
    },
    full: (input) => {
        return normalize(sanitizeHtml(input)).replace(/^(\.\.(\/|\\|$))+/, '');
    }
}

module.exports = sanitize;
