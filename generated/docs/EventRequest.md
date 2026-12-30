
# EventRequest


## Properties

Name | Type
------------ | -------------
`type` | string
`customerRef` | string
`customerEmail` | string
`clickId` | string
`affSlug` | string
`idempotencyKey` | string
`occurredAt` | Date
`externalId` | string
`amountCents` | number
`currency` | string
`productName` | string

## Example

```typescript
import type { EventRequest } from '@refvoy/node'

// TODO: Update the object below with actual values
const example = {
  "type": null,
  "customerRef": null,
  "customerEmail": null,
  "clickId": null,
  "affSlug": null,
  "idempotencyKey": null,
  "occurredAt": null,
  "externalId": null,
  "amountCents": null,
  "currency": null,
  "productName": null,
} satisfies EventRequest

console.log(example)

// Convert the instance to a JSON string
const exampleJSON: string = JSON.stringify(example)
console.log(exampleJSON)

// Parse the JSON string back to an object
const exampleParsed = JSON.parse(exampleJSON) as EventRequest
console.log(exampleParsed)
```

[[Back to top]](#) [[Back to API list]](../README.md#api-endpoints) [[Back to Model list]](../README.md#models) [[Back to README]](../README.md)


