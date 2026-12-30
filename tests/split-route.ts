import routes from './pilot/routes.json' with { type: 'json' }

// Land right of center on dispatch, launch, steer left, gather right,
// then release and center for the last pair.
export const splitRun = routes.splitRun
