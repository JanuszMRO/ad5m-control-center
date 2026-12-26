# Translation review
Spanish source strings are the keys in app/src/main/assets/locales/*.js. Edit the values only, retaining leading and trailing spaces for combined messages. English is the fallback. Android notification text lives in app/src/main/java/es/ad5x/control/community/Languages.java. No translation service is required.

Run node tests/languages.test.cjs with Playwright and CHROMIUM pointing to Chromium. Run scripts/test-jvm.sh with the build environment described in BUILD.md. On Android check first start, manual selection after restarting, notification channels and alerts. For corrections report the language, screen, current text and proposed wording. Remove printer identifiers, IP and PIN from screenshots.
