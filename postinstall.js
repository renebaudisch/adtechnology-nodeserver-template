const fs = require('fs');
const {spawnSync} = require("child_process");
const cwd = process.cwd();
const webDir = "ace-be" + (/_beta/.test(cwd) ? "-beta" : "");

const serviceString = '[Unit]\n' +
    'Description=Template for NodeServer\n' +
    '\n' +
    '[Service]\n' +
    'ExecStart=node ' + cwd + '/index.js\n' +
    'Restart=always\n' +
    'User=adtechnology\n' +
    'Group=adtechnology\n' +
    'WorkingDirectory=' + cwd + '\n' +
    '\n' +
    '[Install]\n' +
    'WantedBy=multi-user.target\n';

fs.writeFileSync(`/etc/systemd/system/${webDir}.service`, serviceString);

let spawn;

spawn = spawnSync('/usr/bin/sudo', ['service', webDir, 'stop'], { stdio: ['inherit', 'inherit', 'pipe'] });
if (spawn.error) {
    console.log(spawn.error);
}

spawn = spawnSync('/usr/bin/sudo', ['systemctl', 'daemon-reload'], { stdio: ['inherit', 'inherit', 'pipe'] });
if (spawn.error) {
    console.log(spawn.error);
}

spawn = spawnSync('/usr/bin/sudo', ['systemctl', 'enable', `${webDir}.service`], { stdio: ['inherit', 'inherit', 'pipe'] });
if (spawn.error) {
    console.log(spawn.error);
}

spawn = spawnSync('/usr/bin/sudo', ['service', webDir, 'start'], { stdio: ['inherit', 'inherit', 'pipe'] });
if (spawn.error) {
    console.log(spawn.error);
}
