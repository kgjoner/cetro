use crate::contexts::work::{
    domain::{error::WorkError, repository::WorkCommandRepository},
    gateway::repository::WorkQueryRepository,
};

pub(crate) trait WorkGatewayState {
    type CommandRepository: WorkCommandRepository;
    type QueryRepository: WorkQueryRepository;

    fn with_command_repository<T>(
        &self,
        action: impl FnOnce(&Self::CommandRepository) -> Result<T, WorkError>,
    ) -> Result<T, WorkError>;

    fn with_query_repository<T>(
        &self,
        action: impl FnOnce(&Self::QueryRepository) -> Result<T, WorkError>,
    ) -> Result<T, WorkError>;

    fn mark_dirty(&self);
}
