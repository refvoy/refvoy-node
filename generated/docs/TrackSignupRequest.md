
# TrackSignupRequest


## Properties

Name | Type
------------ | -------------
`publicKey` | string
`email` | string
`customerRef` | string
`clickId` | string
`affSlug` | string

## Example

```typescript
import type { TrackSignupRequest } from '@refvoy/node'

// TODO: Update the object below with actual values
const example = {
  "publicKey": null,
  "email": null,
  "customerRef": null,
  "clickId": null,
  "affSlug": null,
} satisfies TrackSignupRequest

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as TrackSignupRequest
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


