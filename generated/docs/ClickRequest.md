
# ClickRequest


## Properties

Name | Type
------------ | -------------
`slug` | string
`subId` | string
`ip` | string
`ua` | string
`referrer` | string
`landingPath` | string
`to` | string

## Example

```typescript
import type { ClickRequest } from '@refvoy/node'

// TODO: Update the object below with actual values
const example = {
  "slug": null,
  "subId": null,
  "ip": null,
  "ua": null,
  "referrer": null,
  "landingPath": null,
  "to": null,
} satisfies ClickRequest

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as ClickRequest
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


