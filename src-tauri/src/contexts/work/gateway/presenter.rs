use crate::contexts::work::domain::error::WorkError;

pub(crate) fn present<T>(result: Result<T, WorkError>) -> Result<T, String> {
    result.map_err(|error| error.to_string())
}
