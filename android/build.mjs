// Builds dist/FilePlease.apk without Gradle.
// Needs JAVA_HOME (JDK 17 or newer), ANDROID_HOME (build-tools 36.0.0 and platform android-36),
// and KEY_DIR, a folder outside this repository with fileplease.jks and password.txt.
import { execFileSync } from 'node:child_process'
import { cpSync, mkdirSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'

const VERSION_CODE = '1' // Raise for every release, or phones refuse the update.
const VERSION_NAME = '1.0'

const { JAVA_HOME, ANDROID_HOME, KEY_DIR } = process.env
if (!JAVA_HOME || !ANDROID_HOME || !KEY_DIR) throw new Error('Set JAVA_HOME, ANDROID_HOME and KEY_DIR first.')
const here = import.meta.dirname
const build = join(here, 'build')
const apk = join(here, '../dist/FilePlease.apk')
const tools = join(ANDROID_HOME, 'build-tools/36.0.0')
const platform = join(ANDROID_HOME, 'platforms/android-36/android.jar')
const run = (program, ...args) => execFileSync(program, args, { stdio: 'inherit' })
const java = (name, ...args) => run(join(JAVA_HOME, 'bin', name), ...args)

run(process.execPath, join(here, '../build.mjs'))
rmSync(build, { recursive: true, force: true })
mkdirSync(join(build, 'classes'), { recursive: true })
cpSync(join(here, '../dist/FilePlease.html'), join(build, 'assets/FilePlease.html'))

run(join(tools, 'aapt2'), 'compile', '--dir', join(here, 'res'), '-o', join(build, 'res.zip'))
// shortcut: target 34, because 35 draws the app under the system bars. Raise it, with inset handling, for Google Play.
run(join(tools, 'aapt2'), 'link', '-o', join(build, 'app.apk'), '-I', platform, '--manifest', join(here, 'AndroidManifest.xml'),
  '-A', join(build, 'assets'), '--java', join(build, 'gen'), '--min-sdk-version', '29', '--target-sdk-version', '34',
  '--version-code', VERSION_CODE, '--version-name', VERSION_NAME, join(build, 'res.zip'))
java('javac', '--release', '17', '-Xlint:-options', '-cp', platform, '-d', join(build, 'classes'),
  join(build, 'gen/app/fileplease/R.java'), join(here, 'java/app/fileplease/MainActivity.java'))
java('jar', '--create', '--file', join(build, 'classes.jar'), '-C', join(build, 'classes'), '.')
java('java', '-cp', join(tools, 'lib/d8.jar'), 'com.android.tools.r8.D8', '--release', '--min-api', '29', '--lib', platform,
  '--output', build, join(build, 'classes.jar'))
java('jar', '--update', '--no-manifest', '--file', join(build, 'app.apk'), '-C', build, 'classes.dex')
run(join(tools, 'zipalign'), '-f', '4', join(build, 'app.apk'), join(build, 'aligned.apk'))
java('java', '-jar', join(tools, 'lib/apksigner.jar'), 'sign', '--ks', join(KEY_DIR, 'fileplease.jks'),
  '--ks-pass', `file:${join(KEY_DIR, 'password.txt')}`, '--v4-signing-enabled', 'false', '--out', apk, join(build, 'aligned.apk'))
console.log(`${apk}: ${Math.round(statSync(apk).size / 1e3)} KB`)
