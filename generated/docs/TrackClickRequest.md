
# TrackClickRequest


## Properties

Name | Type
------------ | -------------
`publicKey` | string
`slug` | string
`subId` | string
`referrer` | string
`landingPath` | string

## Example

```typescript
import type { TrackClickRequest } from '@refvoy/node'

// TODO: Update the object below with actual values
const example = {
  "publicKey": null,
  "slug": null,
  "subId": null,
  "referrer": null,
  "landingPath": null,
} satisfies TrackClickRequest

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as TrackClickRequest
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


