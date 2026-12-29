# Extending/Developing

## Prerequisites

* [NodeJS](https://nodejs.org/en/download)/npm [1].
* [j•ko](https://jko-doc.github.io/) [2].
* [Git](https://git-scm.com/downloads) (if you are going to clone the project).

> [1] [Downloading NodeJS](https://nodejs.org/en/download) will also download and provide [`npm`](https://docs.npmjs.com/downloading-and-installing-node-js-and-npm#using-a-node-installer-to-install-nodejs-and-npm).  
> [2] [j•ko](https://jko-doc.github.io/) is installed automatically when running `npm install`.

## Getting it

[Clone](https://help.github.com/articles/cloning-a-repository/) the project in the desired folder by executing:

```sh
git clone https://github.com/gmullerb/eslint-plugin-regex
```

or

```sh
git clone https://gitlab.com/gmullerb/eslint-plugin-regex
```

(you can also fork)

## Set up

Run:

```sh
npm install
```

It will install project dependencies, as [eslint](https://www.npmjs.com/package/eslint), [any-eslint-parser](https://www.npmjs.com/package/any-eslint-parser), [eslint-plugin-base-style-config](https://www.npmjs.com/package/eslint-plugin-base-style-config), etc.

> Recommendation: After installation, run `jko check` to verify that the initial code passes all checks.

### Scripts

[`package.json`](../package.json):

- `lint:common`: checks common style of "all" files defined in [`.eslintrc-any.json`](../.eslintrc-any.json) using [any-eslint-parser](https://www.npmjs.com/package/any-eslint-parser).
- `lint:source`: checks eslint style of `js` files.
- `lint`: runs both lints (`lint:common` and `lint:source`).
- `test:min`: runs test.
- `test`: runs test with coverage report.

Additionally:

* `jko check`: runs all validation tasks (`lint`, `test`, etc.).
* `jko`: will list all available script/task for the project.

## Folders structure

```text
  /lib
    /rules
    /utils
  /tests
    /lib
      /rules
```

- `lib/rules`: Rules files.
- `lib/utils`: Utilities files.
- `tests/lib/rules`: Test files.

## Pre-Push Validation

When pushing code to the repository, run `jko prepush` or `gitlab-ci-local` to verify that everything will run correctly in the repository's CI pipeline. Alternatively, use `jko git:push` to perform the checks and push the code directly.

## Main documentation

[Back](../README.md)
