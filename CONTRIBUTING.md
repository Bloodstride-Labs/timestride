# Contributing to Timestride

Choose an [open issue](https://github.com/Bloodstride-Labs/timestride/issues) and check the conversation before starting. Fork main and use a focused branch. Keep algorithms in Blood and include a regression case with an independent expected result.

## Verify a checkout

Use Node 22+ to run node tests/check.mjs and node tests/demo.mjs. For the demo, run python -m http.server 8000 --bind 127.0.0.1 --directory web and visit http://127.0.0.1:8000/. Check the keyboard controls, reset and invalid input.

For native changes, install Blood 0.0.25, Clang 16+ and wasm-ld. On Linux, run these commands from the checkout.

~~~sh
cd native
blood check
blood lint
blood test
blood build timestride --emit cdylib --opt 3 --emit-header ../timestride.h -o ../timestride.so
blood build timestride --emit cdylib --opt 3 --target wasm32-unknown-unknown -o ../web/timestride.wasm
cd ..
clang -I. examples/basic.c ./timestride.so -o basic
LD_LIBRARY_PATH="$PWD" ./basic
node tests/check.mjs
node tests/demo.mjs
~~~

On Windows use the MSVC x64 development shell, lld-link and the Windows SDK. Build a .dll and link its .lib. Include the regenerated header and WebAssembly module when the kernel changes.

## Pull request requirements

Use the [PR template](.github/pull_request_template.md) and include verification results. All authors except harshitgupta31415 must declare AI use. If assisted, list the model names on a separate `Model:` line, describe their role and explain how you checked the result. Read the [submission rules](AGENTS.md#pull-requests).

Everyone who uses AI to write or edit any part of the code, PR title or PR description must star the target repository before submitting, even for a single line or a small wording change. You should also [follow Bloodstride Labs](https://github.com/Bloodstride-Labs) and [star the organization’s other repositories](https://github.com/Bloodstride-Labs?tab=repositories).
