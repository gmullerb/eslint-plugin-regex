//  Copyright (c) 2020-present Gonzalo Müller Bravo.
//  Licensed under the MIT License (MIT), see LICENSE.txt
/* eslint-disable max-lines */
const { buildCreateFunction } = require('../utils/create-utils.js')
const { formatReportMessage } = require('../utils/report-utils.js')
const { shouldCheck } = require('../utils/check-utils.js')

const { REGEX_FLAGS_FIELD_DEFINITION, FILES_FIELD_DEFINITION } = require('./common-fields-definitions.js')

/**
 * @param {string} source Text that was checked.
 * @param {number} foundAt Start position where the regex was found.
 * @returns {{ line: number, column: number }} Location required to report the error.
 */
const foundStartLocation = (source, foundAt) => {
  return Array.from(source.substring(0, foundAt))
    .reduce((result, char) => char !== '\n'
      ? { line: result.line, column: result.column + 1 }
      : { line: result.line + 1, column: 0 },
    { line: 1, column: 0 })
}

/**
 * @typedef {{ $: RegExpExecArray, matchStart: number, nextChar: number }} MatchDetail
 * @typedef {{ replacement: string | { function: string }, message?: string }} DetailedSuggestion
 * @typedef {string | DetailedSuggestion} SuggestionDefinition
 * @typedef {{ suggestions?: SuggestionDefinition[] }} SuggestionsDetails
 * @typedef {{ replacement?: string | { function: string }, id?: string, message?: string, files?: { ignore?: string, inspect?: string }, regex: string, flags?: string }} PatternDetails
 * @typedef {{ ignore: RegExp, inspect: RegExp } | false} FilesRegex
 * @typedef {{ regex: RegExp, details: PatternDetails & SuggestionsDetails, files: FilesRegex }} Pattern
 * @typedef {* | null | undefined} Fix
 * @typedef {{ replaceTextRange: Function }} Fixer
 */

/**
 * @callback FixFunction
 * @param {Fixer} fixer ESLint fixer
 * @returns {Fix} Fix to apply
 */

/**
 * @callback ReplacementFunction
 * @param {number} from Index of the source where the replacement start
 * @param {MatchDetail} matchDetail Information for replacement
 * @returns {FixFunction} Function that creates the replacement fix
 */

/**
 * @typedef {{ desc: string, fix: FixFunction }} SuggestionReport
 */

/**
 * @callback SuggestionsFunction
 * @param {number} from Index of the source where the replacement start
 * @param {MatchDetail} matchDetail Information for replacement
 * @returns {SuggestionReport[]} Suggestions to be reported
 */

/**
 * @callback ReportFunction
 * @param {{ loc: { start: { line: number, column: number } }, message: string, fix: FixFunction, suggest?: SuggestionReport[] }} reportDetail Report information
 * @returns {void}
 */

/**
 * @param {string} source Text to inspect
 * @param {Pattern} pattern Information of the pattern to be used to inspect.
 * @param {ReplacementFunction} replace Replacement function
 * @param {SuggestionsFunction | undefined} suggest Suggestions function
 * @param {ReportFunction} report Report function
 * @returns {void}
 */
const checkRegex = (source, pattern, replace, suggest, report) => {
  /**
   * @returns {MatchDetail | undefined} Result from the check.
   */
  const checkRegexInSource = () => {
    const foundDetail = pattern.regex.exec(source)
    return !!foundDetail && {
      $: foundDetail,
      matchStart: foundDetail.index,
      nextChar: pattern.regex.lastIndex
    }
  }
  const message = formatReportMessage(
    pattern,
    from => `Invalid regular expression ${from} found`
  )
  pattern.regex.test('')
  let matchDetail = { matchStart: -1, nextChar: 0 }
  while(matchDetail.matchStart !== matchDetail.nextChar && (matchDetail = checkRegexInSource()))
    report(Object.assign({
      loc: { start: foundStartLocation(source, matchDetail.matchStart) },
      message,
      fix: replace(0, matchDetail)
    }, suggest ? { suggest: suggest(0, matchDetail) } : undefined))
}

/**
 * @param {string} replacement Function body or expression used to build the replacement function.
 * @returns {((match: string[]) => string) | null} Replacement function or null when the function definition is invalid.
 */
const buildReplacementFunction = (replacement) => {
  try {
    const replacementFunction = new Function('text', 'captured', '$', /\breturn\b/.test(replacement) ? replacement : `return ${replacement}`) // eslint-disable-line no-new-func
    return $ => {
      try {
        const replacement = replacementFunction($[0], $.slice(1), $)
        if (typeof replacement === 'string')
          return replacement
      }
      catch(e) {}
      return $[0]
    }
  }
  catch(e) {
    return null
  }
}

/**
 * @param {string | { function: string } | undefined} replacement Data to create the replacement function.
 * @returns {ReplacementFunction} Replacement function
 */
const createReplacement = (replacement) => {
  switch (typeof replacement) {
    case 'string':
      return (from, matchDetail) => fixer => fixer.replaceTextRange([from + matchDetail.matchStart, from + matchDetail.nextChar], replacement)
    case 'object':{
      const replacementFunction = buildReplacementFunction(replacement.function)
      if (typeof replacementFunction === 'function')
        return (from, matchDetail) =>
          fixer => fixer.replaceTextRange(
            [from + matchDetail.matchStart, from + matchDetail.nextChar],
            replacementFunction(Array.from(matchDetail.$))
          )
    }
  }
  return () => undefined
}

/**
 * @param {SuggestionDefinition} suggestion Suggestion definition.
 * @returns {string} Description of the suggestion.
 */
const formatSuggestionDescription = (suggestion) =>
  typeof suggestion !== 'string'
    ? suggestion.message || 'Replace with suggested value'
    : `Replace with "${suggestion}"`

/**
 * @param {PatternDetails & SuggestionsDetails} details Detailed pattern definition.
 * @returns {SuggestionsFunction | undefined} Function that builds the list of suggestions to report.
 */
const createSuggestions = (details) => {
  const suggestions = details.suggestions
  if (!suggestions || !suggestions.length)
    return undefined
  const creators = suggestions.map(suggestion => ({
    desc: formatSuggestionDescription(suggestion),
    fix: createReplacement(typeof suggestion !== 'string' ? suggestion.replacement : suggestion)
  }))
  return (from, matchDetail) => creators.map(creator => ({
    desc: creator.desc,
    fix: creator.fix(from, matchDetail)
  }))
}

/**
 * @param {string} fileName Name of the file being analyzed.
 * @param {string} source Text of the file being analyzed.
 * @param {Pattern[]} patterns Patterns to check.
 * @param {ReportFunction} report Report function.
 * @returns {void}
 */
const checkPatterns = (fileName, source, patterns, report) => {
  patterns.forEach(pattern => shouldCheck(pattern.files, fileName) &&
    checkRegex(
      source,
      pattern,
      createReplacement(pattern.details.replacement),
      createSuggestions(pattern.details),
      report
    ))
}

module.exports = {
  meta: {
    type: 'suggestion',
    fixable: 'code',
    hasSuggestions: true,
    docs: {
      description: 'Invalid regular expressions to be reported',
      category: 'Stylistic Issues',
      url: 'https://eslint-plugin-regex.github.io/docs/rules/invalid-regex-rule.html'
    },
    schema: [{
      title: 'Invalid regular expressions',
      description: 'Settings for invalid regular expression detection',
      type: 'array',
      items: {
        oneOf: [{
          title: 'Invalid pattern',
          description: 'Invalid pattern to be reported',
          type: 'string',
          minLength: 1
        }, {
          title: 'Invalid detailed pattern',
          description: 'Invalid pattern to be looked with possible custom message, custom ignored file pattern and custom inspect file pattern',
          type: 'object',
          properties: {
            id: {
              title: 'Invalid pattern Id',
              description: 'Invalid pattern Id to be reported',
              type: 'string',
              minLength: 2
            },
            regex: {
              title: 'Invalid pattern',
              description: 'Invalid regular expression to look for',
              type: 'string',
              minLength: 1
            },
            flags: REGEX_FLAGS_FIELD_DEFINITION,
            replacement: {
              oneOf:[{
                title: 'Replacement',
                description: 'Replacement for invalid pattern',
                type: 'string'
              }, {
                title: 'Detailed replacement',
                description: 'Detailed replacements for invalid patterns',
                type: 'object',
                properties: {
                  function: {
                    title: 'Replacement function',
                    description: 'Function used to replace the found pattern. It receives the found text and must return the replacement text',
                    type: 'string',
                    minLength: 1
                  }
                },
                required: ['function'],
                maxProperties: 1
              }]
            },
            suggestions: {
              title: 'Suggestions',
              description: 'Suggestions for invalid patterns',
              type: 'array',
              items: {
                oneOf: [{
                  title: 'Suggestion',
                  description: 'Suggestion for invalid pattern',
                  type: 'string'
                }, {
                  title: 'Detailed suggestion',
                  description: 'Detailed suggestion for invalid patterns',
                  type: 'object',
                  properties: {
                    replacement: {
                      title: 'Suggestion replacement',
                      description: 'Replacement suggested for the found pattern',
                      oneOf: [{
                        title: 'Static replacement',
                        description: 'Static replacement text suggested for the found pattern',
                        type: 'string',
                        minLength: 1
                      }, {
                        title: 'Dynamic replacement',
                        description: 'Function used to generate a replacement for the found pattern',
                        type: 'object',
                        properties: {
                          function: {
                            title: 'Suggestion function',
                            description: 'Function used to suggest a replacement for the found pattern. It receives the found text and must return the suggestion text',
                            title: 'Suggestion function',
                            type: 'string',
                            minLength: 1
                          }
                        },
                        required: ['function'],
                        maxProperties: 1,
                      }]
                    },
                    message: {
                      title: 'Suggestion message',
                      description: 'Message describing the suggestion to be shown',
                      type: 'string',
                      minLength: 1
                    }
                  },
                  required: ['replacement']
                }]
              },
              minItems: 1
            },
            message: {
              title: 'Invalid message',
              description: 'Message to be shown when Invalid pattern is found',
              type: 'string',
              minLength: 3
            },
            files: FILES_FIELD_DEFINITION
          },
          required: ['regex']
        }]
      },
      minItems: 1
    }, {
      title: 'Ignore file pattern',
      description: 'Regular expressions of the files to be ignored when validating all the defined patterns',
      type: 'string',
      minLength: 2
    }]
  },
  create: buildCreateFunction(checkPatterns)
}
